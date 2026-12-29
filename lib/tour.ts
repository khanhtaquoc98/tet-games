'use client';

import { enterTable, leaveRoom, tableTour, tourHooks } from './app';
import { GAMES } from './catalog';
import { drawTables, isRankedOnce, luckyPoints, ranking, scoreTable, shuffle, type TourGame } from './engine/tour';
import { sound } from './engine/audio.js';
import { realtime, tourLink } from './realtime';
import { addChat, commit, state, toast } from './store';
import type { Message, Room } from './types';

export interface TourPerson {
  id: string;
  name: string;
  isBot: boolean;
  /** Looks on, takes no part in the draw. */
  viewer: boolean;
  score: number;
  /** Points from the game being played, and the place held before it. */
  gained: number;
  before: number;
  /** Not heard for a moment. */
  away?: boolean;
  /** Left: gets no seat, but keeps the points for when they come back. */
  gone?: boolean;
}

export interface TourTable {
  id: string;
  ids: string[];
  /** Rounds that have been counted. */
  rounds: number;
  points: Record<string, number>;
  places: string[][];
  done: boolean;
}

export interface TourConfig {
  name: string;
  games: TourGame[];
  max: number;
  /** Seconds the ranking stays before the next game, 0 = the host goes on. */
  gap: number;
  isPrivate: boolean;
}

export interface TourState extends TourConfig {
  code: string;
  hostId: string;
  /** Goes up with each new host, so an outdated one steps back. */
  term: number;
  phase: 'lobby' | 'draw' | 'play' | 'standings' | 'podium';
  /** Index of the game. */
  at: number;
  people: TourPerson[];
  tables: TourTable[];
  lucky: string | null;
  /** Everyone who has been the lucky one. */
  had: string[];
  /** Local clock; 0 = waits for the host. */
  endsAt: number;
}

export const TOUR_PREFIX = 'TOUR';
const SAVE_KEY = 'tour_v1';
const DRAW_TIME = 10;
/** Time to look at the last cards or the last move before everyone leaves the table. */
const LINGER = 7000;
const AWAY = 10000;
const GONE = 40000;
const PATIENCE = 16000;

export const isTourHost = () => !!state.tour && state.tour.hostId === state.user?.id;
export const personOf = (id: string) => state.tour?.people.find(p => p.id === id);
export const nameOf = (id: string) => personOf(id)?.name ?? 'Người chơi';
export const me = () => personOf(state.user?.id ?? '');
export const players = () => state.tour?.people.filter(p => !p.viewer) ?? [];
export const standings = () => ranking(players());
export const gameNow = () => state.tour!.games[state.tour!.at];
export const myTable = () => state.tour?.tables.find(t => t.ids.includes(state.user?.id ?? ''));

let heardAt = 0;
let ticker: ReturnType<typeof setInterval> | null = null;
let beatAt = 0;
let helloAt = 0;
let taking = false;
let searching = false;
let doneAt = 0; // host: when the last table finished
let playAt = 0; // host: when this game's tables opened
const lastSeen = new Map<string, number>();

/* ------------------------------------------------------------ in and out */

const person = (id: string, name: string, viewer: boolean, isBot = false): TourPerson =>
  ({ id, name, isBot, viewer, score: 0, gained: 0, before: 0 });

export async function createTour(config: TourConfig, viewer: boolean) {
  await leaveRoom();
  const user = state.user!;
  const code = `${TOUR_PREFIX}-${Math.floor(1000 + Math.random() * 9000)}`;
  open({ ...config, code, hostId: user.id, term: 0, phase: 'lobby', at: 0, people: [person(user.id, user.name, viewer)], tables: [], lucky: null, had: [], endsAt: 0 });
  await tourLink.joinRoom(code, { id: user.id, name: user.name, isHost: true });
  if (tourLink.isRoomOffline) toast('Không kết nối được máy chủ. Máy khác chưa thể vào tour này.');
  push();
  return code;
}

function open(tour: TourState) {
  state.chat = [];
  state.unread = 0;
  state.tour = tour;
  heardAt = Date.now();
  tourLink.onMessage = receive;
  tourLink.onReconnect = () => (isTourHost() ? push() : hello());
  tourLink.onPresence = () => { if (tourLink.isRoomOffline !== wasOffline) { wasOffline = tourLink.isRoomOffline; commit(); } };
  tourLink.stamp = () => ({});
  tourHooks.rename = name => act({ t: 'name', name });
  tourHooks.chat = text => tourLink.send({ type: 'CHAT_MSG', senderName: state.user!.name, text });
  Object.assign(tourHooks, { stopTable, end: endTour });
  if (ticker) clearInterval(ticker);
  ticker = setInterval(tick, 500);
}
let wasOffline = false;

/** What went wrong, or null when inside. */
export async function joinTour(code: string, viewer: boolean): Promise<'offline' | 'notfound' | 'silent' | 'left' | null> {
  if (state.tour?.code === code) return null;
  await leaveRoom();
  const user = state.user!;
  let found: TourState | null = null;
  searching = true;
  tourLink.onMessage = data => { if (data.type === 'TOUR_STATE') found = unpack(data.tour); };
  await tourLink.joinRoom(code, { id: user.id, name: user.name, isHost: false });
  const hostIsListed = () => tourLink.presence.some(p => p.isHost && p.id !== user.id);
  for (let i = 0; !found && searching && i < (hostIsListed() ? 16 : 4); i++) {
    tourLink.send({ type: 'TOUR_HELLO', person: { id: user.id, name: user.name }, viewer });
    for (let waited = 0; !found && searching && waited < 1400; waited += 60) await new Promise(r => setTimeout(r, 60));
    if (tourLink.isRoomOffline) break;
  }
  if (!searching) return 'left';
  searching = false;
  if (!found) {
    // Everyone was gone for a moment, a reload of the only device for one: go on from the last state seen here
    const saved = load(code);
    if (saved && !hostIsListed()) {
      open({ ...saved, hostId: user.id, term: saved.term + 1 });
      tourLink.setHost(true);
      welcome(user.id, user.name, viewer);
      playAt = Date.now();
      push();
      return null;
    }
    const why = tourLink.isRoomOffline ? 'offline' : hostIsListed() ? 'silent' : 'notfound';
    await tourLink.leaveRoom();
    return why;
  }
  open(found);
  wantViewer = viewer;
  accept(found);
  commit();
  return null;
}
let wantViewer = false;

/** `mayReturn`: the page went away without pressing leave. */
function sayBye(mayReturn: boolean) {
  const tour = state.tour;
  if (!tour) return;
  const id = state.user!.id;
  if (isTourHost()) {
    realtime.unpublishRoom(tour.code);
    const heir = heirs().find(p => p.id !== id && !p.away);
    depart(id, mayReturn);
    if (!heir) return tourLink.send({ type: 'TOUR_CLOSED', mayReturn });
    tour.hostId = heir.id;
    tour.term++;
    send();
  } else tourLink.send({ type: 'TOUR_BYE', id, mayReturn });
}

export async function leaveTour() {
  searching = false;
  if (!state.tour) return tourLink.leaveRoom();
  sayBye(false);
  try { localStorage.removeItem(SAVE_KEY); } catch {}
  await shut();
}

async function shut() {
  if (ticker) clearInterval(ticker);
  ticker = null;
  watching = going = null;
  lastSeen.clear();
  finishedAt.clear();
  const left = leaveRoom();
  state.tour = null;
  state.dialog = null;
  commit();
  await Promise.all([left, tourLink.leaveRoom()]);
}

if (typeof window !== 'undefined') {
  // Capture: Supabase closes the connection in its own pagehide listener, added before this file loads
  window.addEventListener('pagehide', () => sayBye(true), true);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden || !state.tour) return;
    heardAt = Date.now();
    if (isTourHost()) push();
    else hello();
  });
}

/** People first, then those who only look on. */
const heirs = () => {
  const people = state.tour!.people.filter(p => !p.isBot && !p.gone);
  return [...people.filter(p => !p.viewer), ...people.filter(p => p.viewer)];
};

/* ------------------------------------------------------------ one state for all */

/** Clocks of two devices differ, so the time left travels. */
const pack = (tour: TourState): TourState => ({ ...tour, endsAt: tour.endsAt ? Math.max(1, tour.endsAt - Date.now()) : 0 });
const unpack = (tour: TourState): TourState => ({ ...tour, endsAt: tour.endsAt ? Date.now() + tour.endsAt : 0 });

function send() {
  beatAt = Date.now();
  tourLink.send({ type: 'TOUR_STATE', tour: pack(state.tour!) });
}

function save() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify({ at: Date.now(), tour: pack(state.tour!) })); } catch {}
}
function load(code: string): TourState | null {
  try {
    const saved = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    const isMine = saved?.tour.code === code && Date.now() - saved.at < 3 * 3600 * 1000 && saved.tour.people.some((p: TourPerson) => p.id === state.user!.id);
    return isMine ? unpack(saved.tour) : null;
  } catch {
    return null;
  }
}

/** Host: call once after changing the tour. */
function push() {
  const tour = state.tour!;
  send();
  save();
  if (tour.isPrivate) realtime.unpublishRoom(tour.code);
  else realtime.publishRoom({
    id: tour.code, name: tour.name, gameType: tour.games[0].type, tour: { games: tour.games.map(g => g.type) },
    hostId: tour.hostId, hostName: nameOf(tour.hostId), bet: 1, maxPlayers: tour.max, playerCount: players().length, isPrivate: false,
    status: tour.phase === 'lobby' ? 'waiting' : tour.phase === 'podium' ? 'finished' : 'playing'
  });
  follow();
  commit();
}

function accept(tour: TourState) {
  const before = state.tour!;
  const isNewHost = before.hostId !== tour.hostId;
  state.tour = tour;
  heardAt = Date.now();
  if (isNewHost) {
    tourLink.setHost(isTourHost());
    if (isTourHost()) becomeHost();
    else if (before.hostId === state.user!.id) realtime.stopHosting();
  }
  const mine = me();
  if (!isTourHost() && (!mine || mine.away || mine.gone)) hello();
  if (before.phase !== tour.phase && tour.phase === 'draw') sound.playShuffle();
  save();
  follow();
}

function becomeHost() {
  lastSeen.clear();
  doneAt = 0;
  playAt = Date.now();
  toast('Bạn là chủ tour mới');
  push();
}

function hello() {
  if (Date.now() - helloAt < 1200) return;
  helloAt = Date.now();
  tourLink.send({ type: 'TOUR_HELLO', person: { id: state.user!.id, name: state.user!.name }, viewer: wantViewer });
}

function receive(data: Message) {
  const tour = state.tour;
  if (!tour) return;
  if (data.type === 'CHAT_MSG') addChat(data.senderName, data.text, false);
  else if (data.type === 'TOUR_STATE') {
    const theirs = data.tour as TourState;
    // Two devices may both think they are the host. The later term wins
    const isNewer = theirs.term > tour.term || (theirs.term === tour.term && theirs.hostId <= tour.hostId);
    if (!isNewer) { if (isTourHost()) send(); return; }
    accept(unpack(theirs));
  } else if (data.type === 'TOUR_CLOSED') {
    if (data.senderId !== tour.hostId) return;
    // The host only lost the page: someone who looks on may still be here, or the host comes back
    if (data.mayReturn) return;
    void shut();
    toast('Chủ tour đã đóng tour');
    return;
  } else if (data.type === 'TOUR_KICK') {
    if (data.id !== state.user?.id) return;
    void shut();
    toast('Chủ tour đã mời bạn ra khỏi tour');
    return;
  } else if (!isTourHost()) return;
  else if (data.type === 'TOUR_HELLO') {
    welcome(data.person.id, data.person.name, data.viewer);
    push();
  } else if (data.type === 'TOUR_BYE') {
    depart(data.id, data.mayReturn);
    push();
  } else if (data.type === 'TOUR_ACTION') perform(data.id, data.action);
  else if (data.type === 'TOUR_REPORT') report(data.tableId, data.round, data.places, data.over);
  commit();
}

/* ------------------------------------------------------------ people (host) */

function welcome(id: string, name: string, viewer: boolean) {
  const tour = state.tour!;
  lastSeen.set(id, Date.now());
  const known = personOf(id);
  if (known) {
    known.away = known.gone = false;
    known.name = name;
    return;
  }
  // Coming in half-way or with every seat taken means looking on. They can ask for a seat from there
  const late = tour.phase !== 'lobby' || players().length >= tour.max;
  tour.people.push(person(id, name, viewer || late));
  addChat('Tour', `${name} đã vào${viewer || late ? ' xem' : ''}.`);
}

function depart(id: string, mayReturn: boolean) {
  const tour = state.tour!;
  const who = personOf(id);
  if (!who) return;
  if (mayReturn) who.away = true;
  else if (tour.phase === 'lobby' || who.viewer) tour.people = tour.people.filter(p => p !== who);
  else Object.assign(who, { away: true, gone: true });
}

type Action = { t: 'role'; viewer: boolean } | { t: 'name'; name: string };

export function act(action: Action) {
  if (action.t === 'role') wantViewer = action.viewer;
  if (isTourHost()) perform(state.user!.id, action);
  else tourLink.send({ type: 'TOUR_ACTION', id: state.user!.id, action });
}

function perform(id: string, action: Action) {
  const tour = state.tour!;
  const who = personOf(id);
  if (!who) return;
  if (action.t === 'name') who.name = action.name;
  else if (action.viewer) {
    if (tour.phase === 'play' && tour.tables.some(t => !t.done && t.ids.includes(id))) return;
    who.viewer = true;
  } else if (players().length < tour.max) who.viewer = false;
  push();
}

const BOTS = ['Cô Ba', 'Chú Tư', 'Dì Út', 'Anh Hai', 'Bà Năm', 'Cậu Bảy', 'Mợ Tám', 'Ông Sáu', 'Bé Mận', 'Bé Đào', 'Thím Chín', 'Bác Cả', 'Cô Mười', 'Dượng Ba', 'Bé Na'];
export function addBot() {
  if (!isTourHost() || players().length >= state.tour!.max) return;
  const names = new Set(state.tour!.people.map(p => p.name));
  sound.playClick();
  state.tour!.people.push(person(`bot_${Date.now()}_${Math.floor(Math.random() * 1e4)}`, BOTS.find(n => !names.has(n)) ?? 'Bot', false, true));
  push();
}

export function removePerson(id: string) {
  if (!isTourHost()) return;
  tourLink.send({ type: 'TOUR_KICK', id });
  depart(id, false);
  push();
}

export function giveTour(id: string) {
  const tour = state.tour!;
  if (!isTourHost()) return;
  realtime.unpublishRoom(tour.code);
  tour.hostId = id;
  tour.term++;
  tourLink.setHost(false);
  heardAt = Date.now();
  send();
  toast(`${nameOf(id)} là chủ tour mới`);
}

/* ------------------------------------------------------------ the programme (host) */

export function configureTour(config: TourConfig) {
  if (!isTourHost() || state.tour!.phase !== 'lobby') return;
  Object.assign(state.tour!, config);
  push();
}

export const canStart = () => players().filter(p => !p.gone).length >= 2;

export function startTour() {
  const tour = state.tour!;
  if (!isTourHost() || !canStart()) return;
  tour.people.forEach(p => { p.score = 0; });
  tour.had = [];
  draw(0);
}

function draw(at: number) {
  const tour = state.tour!;
  const game = tour.games[at];
  const ready = players().filter(p => !p.gone);
  if (ready.length < 2) {
    tour.endsAt = 0;
    toast('Cần ít nhất 2 người để chơi tiếp');
    return push();
  }
  const ranks = new Map(standings().map(p => [p.id, p.rank]));
  tour.people.forEach(p => { p.gained = 0; p.before = at ? ranks.get(p.id) ?? 0 : 0; });
  const { tables, lucky } = drawTables(ready.map(p => p.id), game.type, tour.had);
  Object.assign(tour, {
    at, lucky, phase: 'draw', endsAt: Date.now() + DRAW_TIME * 1000,
    tables: tables.map((ids, i): TourTable => ({
      id: `${GAMES[game.type].prefix}-${tour.code.slice(TOUR_PREFIX.length + 1)}-${Date.now().toString(36).slice(-4).toUpperCase()}${i + 1}`,
      ids, rounds: 0, points: {}, places: [], done: false
    }))
  });
  if (lucky) {
    tour.had.push(lucky);
    award(lucky, luckyPoints(game));
  }
  sound.playShuffle();
  push();
}

function award(id: string, points: number) {
  const who = personOf(id);
  if (!who) return;
  who.score += points;
  who.gained += points;
}

/** Host: on to whatever comes next without waiting for the clock. */
export function goOn() {
  const tour = state.tour!;
  if (!isTourHost()) return;
  if (tour.phase === 'draw') {
    Object.assign(tour, { phase: 'play', endsAt: 0 });
    playAt = Date.now();
    doneAt = 0;
    push();
  } else if (tour.phase === 'standings') draw(tour.at + 1);
}

function endGame() {
  const tour = state.tour!;
  const isLast = tour.at >= tour.games.length - 1;
  Object.assign(tour, isLast ? { phase: 'podium', endsAt: 0 } : { phase: 'standings', endsAt: tour.gap ? Date.now() + tour.gap * 1000 : 0 });
  push();
}

export function endTour() {
  if (!isTourHost()) return;
  Object.assign(state.tour!, { phase: 'podium', endsAt: 0 });
  push();
}

/** Same people, same programme, everyone back to zero. */
export function newTour() {
  const tour = state.tour!;
  if (!isTourHost()) return;
  tour.people = tour.people.filter(p => !p.gone);
  tour.people.forEach(p => Object.assign(p, { score: 0, gained: 0, before: 0 }));
  Object.assign(tour, { phase: 'lobby', at: 0, tables: [], lucky: null, had: [], endsAt: 0 });
  push();
}

function report(id: string, round: number, places: string[][], over = false) {
  const tour = state.tour!;
  const table = tour.tables.find(t => t.id === id);
  if (tour.phase !== 'play' || !table || table.done || table.rounds !== round) return;
  const game = tour.games[tour.at];
  table.rounds++;
  table.places = places;
  if (!isRankedOnce(game.type)) count(table);
  if (over || table.rounds >= game.rounds) close(table);
  push();
}

/** Adds the points of the places the table has now. */
function count(table: TourTable) {
  Object.entries(scoreTable(gameNow(), table.ids, table.places)).forEach(([id, points]) => {
    table.points[id] = (table.points[id] ?? 0) + points;
    award(id, points);
  });
}

function close(table: TourTable) {
  table.done = true;
  if (isRankedOnce(gameNow().type) && table.places.length) count(table);
}

/** Host: a table that takes too long ends with the points it has. */
export function stopTable(id: string) {
  const table = state.tour?.tables.find(t => t.id === id);
  if (!isTourHost() || !table || table.done) return;
  close(table);
  push();
}

function watchPeople(now: number) {
  const tour = state.tour!;
  if (!realtime.isConfigured || tourLink.isRoomOffline) return lastSeen.clear();
  const online = new Set(tourLink.presence.map(p => p.id));
  let changed = false;
  for (const p of tour.people) {
    if (p.isBot || p.id === tour.hostId || p.gone) continue;
    if (online.has(p.id) && !p.away) { lastSeen.set(p.id, now); continue; }
    if (!lastSeen.has(p.id)) lastSeen.set(p.id, now);
    const silent = now - lastSeen.get(p.id)!;
    if (silent > AWAY && !p.away) { p.away = true; changed = true; }
    if (silent > GONE) { depart(p.id, false); changed = true; }
  }
  if (changed) push();
}

/** Tables where nobody can play: one person left wins, and bots among themselves throw dice. */
function settleEmpty() {
  const tour = state.tour!;
  const game = gameNow();
  let changed = false;
  for (const table of tour.tables.filter(t => !t.done)) {
    const here = table.ids.filter(id => !personOf(id)?.gone);
    if (here.length > 1 && here.some(id => !personOf(id)!.isBot)) continue;
    const isCumulative = isRankedOnce(game.type);
    const left = !here.length ? 0 : isCumulative ? 1 : game.rounds - table.rounds;
    for (let i = 0; i < left; i++) {
      const order = shuffle(here).map(id => [id]);
      table.places = game.type === 'loto' && order.length ? [order[0], order.slice(1).flat()] : order;
      if (!isCumulative) count(table);
    }
    table.rounds = game.rounds;
    close(table);
    changed = true;
  }
  if (changed) push();
}

/* ------------------------------------------------------------ clock */

function tick() {
  const tour = state.tour;
  if (!tour) return;
  const now = Date.now();
  if (isTourHost()) {
    watchPeople(now);
    if (tour.endsAt && now >= tour.endsAt) goOn();
    else if (tour.phase === 'play') {
      if (now - playAt > 8000) settleEmpty();
      if (!tour.tables.every(t => t.done)) doneAt = 0;
      else if (!doneAt) doneAt = now;
      else if (now - doneAt > LINGER) { doneAt = 0; endGame(); }
    }
    if (now - beatAt > 4000) send();
  } else {
    if (tourLink.isRoomOffline) heardAt = now;
    const line = heirs().filter(p => p.id !== tour.hostId && !p.away).findIndex(p => p.id === state.user!.id);
    if (line >= 0 && now - heardAt > PATIENCE + line * 6000) void takeOver();
  }
  referee(now);
  follow();
}

async function takeOver() {
  if (taking) return;
  taking = true;
  const silentSince = heardAt;
  const isHeard = await tourLink.reaches().finally(() => { taking = false; });
  const tour = state.tour;
  if (!isHeard || heardAt !== silentSince || !tour || isTourHost()) return;
  depart(tour.hostId, false);
  tour.hostId = state.user!.id;
  tour.term++;
  tourLink.setHost(true);
  becomeHost();
}

/* ------------------------------------------------------------ which table I am at */

let going: string | null = null;
let watching: string | null = null;
const finishedAt = new Map<string, number>();

function tableRoom(table: TourTable): Room {
  const tour = state.tour!;
  const game = gameNow();
  const info = GAMES[game.type];
  const stack = game.stack ?? 1000;
  return {
    id: table.id, gameType: game.type, name: tour.name, hostId: '', hostName: '', tvId: null, term: 0,
    bet: game.type === 'poker' ? stack / 50 : 1,
    maxPlayers: table.ids.length,
    turnTime: game.time, drawInterval: game.time,
    mode: game.mode ?? info.modes?.options[0][0] ?? '',
    maxSheets: 1, horses: game.horses ?? 2, dice: game.dice ?? 1, stack, nextHand: 0, allowBots: false, isPrivate: true,
    tour: { code: tour.code, seats: table.ids.map(id => ({ id, name: nameOf(id), isBot: !!personOf(id)?.isBot })) }
  };
}

const isOpen = (table?: TourTable) => {
  if (!table) return false;
  if (!table.done) return true;
  if (!finishedAt.has(table.id)) finishedAt.set(table.id, Date.now());
  return Date.now() - finishedAt.get(table.id)! < LINGER;
};

/** Takes this device to the table it belongs to, and back to the board afterwards. */
function follow() {
  const tour = state.tour;
  if (!tour || !state.user) return;
  // The table closed under us
  if (going && state.phase === 'idle' && state.room === null && enteredFor !== going) going = null;
  const mine = myTable();
  let target: string | null = null;
  if (tour.phase === 'play') {
    if (mine && !me()?.gone && (mine.done ? going === mine.id && isOpen(mine) : true)) target = mine.id;
    else if (watching && isOpen(tour.tables.find(t => t.id === watching))) target = watching;
    else watching = null;
  } else watching = null;
  if (target === going) return;
  going = target;
  if (!target) return void leaveRoom();
  const table = tour.tables.find(t => t.id === target)!;
  const line = table.ids.filter(id => !personOf(id)?.isBot && !personOf(id)?.gone).indexOf(state.user.id);
  enteredFor = target;
  void enterTable(tableRoom(table), line < 0 ? null : line).finally(() => { if (enteredFor === target) enteredFor = null; });
}
let enteredFor: string | null = null; // still on the way in

export function watchTable(id: string | null) {
  watching = id;
  follow();
  commit();
}

/* ------------------------------------------------------------ rounds at my table */

let refereed = ''; // the table the counts below are about
let since = 0;
let played = -1;
let startedAt = 0;
let reportedAt = 0;

/** Everyone at the table keeps count, so any of them can take over. Only the host of the table acts. */
function referee(now: number) {
  const { room, tour } = state;
  if (!room?.tour || !tour || state.phase !== 'joined') return;
  const table = tour.tables.find(t => t.id === room.id);
  if (refereed !== room.id) {
    refereed = room.id;
    state.startsAt = 0;
    since = now;
    played = -1;
    startedAt = reportedAt = 0;
  }
  if (!table || table.done || tour.phase !== 'play') {
    if (state.startsAt) { state.startsAt = 0; commit(); }
    return;
  }
  const round = table.rounds;
  if (state.status === 'playing') {
    played = round;
    if (state.startsAt) { state.startsAt = 0; commit(); }
    return;
  }
  if (state.status === 'finished' && played === round) {
    if (!state.isHost || now - reportedAt < 1500) return;
    reportedAt = now;
    const { places, over } = tableTour()!.outcome();
    if (isTourHost()) report(table.id, round, places, over);
    else tourLink.send({ type: 'TOUR_REPORT', tableId: table.id, round, places, over });
    return;
  }
  if (!state.startsAt) {
    // The first round waits for everyone, but not for ever. Lô tô gives time to choose a ticket
    const online = new Set(realtime.presence.map(p => p.id));
    const isFull = !realtime.isConfigured || room.tour.seats.every(s => s.isBot || s.id === state.user!.id || online.has(s.id) || personOf(s.id)?.gone);
    if (round === 0 && !isFull && now - since < 15000) return;
    state.startsAt = now + (round ? 9000 : room.gameType === 'loto' ? 15000 : 5000);
    commit();
  } else if (state.isHost && now >= state.startsAt && now - startedAt > 6000) {
    startedAt = now;
    tableTour()!.start();
    commit();
  }
}

/** Tour points of the round just played, or null when they are only known after the last one. */
export function pointsNow(): Record<string, number> | null {
  const table = state.tour?.tables.find(t => t.id === state.room?.id);
  if (!table || state.tour!.phase !== 'play' || isRankedOnce(gameNow().type)) return null;
  return scoreTable(gameNow(), table.ids, tableTour()!.outcome().places);
}


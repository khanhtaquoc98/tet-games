'use client';

import { sound } from '../engine/audio.js';
import {
  Card as EngineCard, botDecidePlay, canBeat, checkInstantWin, createDeck,
  findSuggestedPlay, getChopAmount, identifyCombination, shuffleDeck, sortCards
} from '../engine/tienlen.js';
import { COUNT_CARDS, penaltyStake, score } from '../engine/tienlen-score';
import { publishRoom } from '../app';
import { realtime } from '../realtime';
import { addChat, commit, isPresent, state, toast } from '../store';
import { Chairs } from './chairs';
import type { GameModule, MatchResult, Message, Seat } from '../types';

export interface Card {
  id: string; rank: number; suit: number; name: string; color: string; imageId: number; value: number;
}
interface Combo { type: string; name: string; isValid: boolean; length?: number; highestCard?: Card }
interface Trick extends Combo { cards: Card[]; playerIndex: number }
type Timer = ReturnType<typeof setTimeout> | null;

const makeCard = (c: { rank: number; suit: number }) => new EngineCard(c.rank, c.suit) as Card;
const plain = (cards: Card[]) => cards.map(({ rank, suit }) => ({ rank, suit }));
const identify = (cards: Card[]) => identifyCombination(cards as never) as Combo;
const beats = (combo: Combo, trick: Trick | null) =>
  canBeat(combo, trick) as { canBeat: boolean; isChop: boolean; reason: string };
export const PLACES = ['nhất', 'nhì', 'ba', 'bét'];
const isThreeOfSpades = (c: Card) => c.rank === 3 && c.suit === 0;

/** Card-game part of the state. Read it in components that already call `useApp()`. */
export const table = {
  seats: [null, null, null, null] as (Seat | null)[],
  mySeat: 0, // -1 while watching
  turn: 0,
  turnEndsAt: 0, // 0 = no time limit
  trick: null as Trick | null,
  pile: null as Trick | null, // last cards on the table; stays visible when a new round starts
  passed: new Set<number>(),
  done: [] as number[], // seats out of cards, first to last
  frozen: new Set<number>(), // had not played a card when the first one finished
  hand: [] as Card[],
  selected: new Set<string>(),
  sortBySuit: false,
  dealing: null as 'shuffle' | 'deal' | null,
  bubbles: {} as Record<number, { id: number; text: string; loud: boolean }>
};

let hands: Card[][] = [[], [], [], []]; // what everyone still holds, so any device can take over as host
/** Every play and pass counts one step. The host repeats where the match stands, so a device that missed a step catches up. */
let dealId = '';
let step = 0;
let steppedAt = 0;
let lastResults: MatchResult[] | null = null;
const chairs = new Chairs();
let isFirstTrick = true;
let lastWinnerId: string | null = null;
let turnTimer: Timer = null;
let timers: Timer[] = []; // shuffle, bots, settlement

const later = (ms: number, job: () => void) => {
  timers.push(setTimeout(() => { job(); commit(); }, ms));
};

function stopTimers() {
  if (turnTimer) clearTimeout(turnTimer);
  timers.forEach(t => t && clearTimeout(t));
  timers = [];
  table.turnEndsAt = 0;
}

export const seatCount = () => state.room?.maxPlayers ?? 4;
export const isWatching = () => table.mySeat < 0;
export const isMyTurn = () => state.status === 'playing' && table.turn === table.mySeat;
export const mySeat = () => table.seats[table.mySeat] ?? null;

/** Seats around the table, from me and then clockwise. */
export function seatOrder() {
  const base = Math.max(0, table.mySeat);
  const all = { 2: ['bottom', 'top'], 3: ['bottom', 'right', 'left'], 4: ['bottom', 'right', 'top', 'left'] };
  const places = all[seatCount() as 2 | 3 | 4] ?? all[4];
  return places.map((place, i) => ({ place, index: (base + i) % places.length }));
}

/** Can the selected cards be played, and if not, why. */
export function selection() {
  const cards = table.hand.filter(c => table.selected.has(c.id));
  if (!isMyTurn()) return { ok: false, reason: '' };
  if (!cards.length) return { ok: false, reason: table.trick ? 'Chọn bài để chặn, hoặc bỏ lượt' : 'Tới lượt bạn, ra bài tự do' };
  const combo = identify(cards);
  if (combo.isValid && isFirstTrick && !table.trick && table.hand.some(isThreeOfSpades) && !cards.some(isThreeOfSpades)) {
    return { ok: false, reason: 'Lượt đầu phải có 3 bích' };
  }
  const result = beats(combo, table.trick);
  return { ok: result.canBeat, reason: result.canBeat ? combo.name : result.reason };
}

/** What the host still waits for before dealing, or null when ready. */
export function startBlocker() {
  const seats = table.seats.filter(Boolean) as Seat[];
  if (seats.length < 2) return 'Cần ít nhất 2 người';
  if (state.room?.tour) return null;
  const unready = seats.filter(s => !s.isBot && !s.isReady && s.id !== state.user?.id);
  return unready.length ? `Chờ ${unready.map(s => s.name).join(', ')} sẵn sàng` : null;
}

function bubble(seat: number, text: string, loud = false) {
  const id = Date.now() + Math.random();
  table.bubbles = { ...table.bubbles, [seat]: { id, text, loud } };
  later(2000, () => { if (table.bubbles[seat]?.id === id) delete table.bubbles[seat]; });
}

function meAsSeat(): Seat {
  const { id, name } = state.user!;
  return { id, name, roomScore: 0, isBot: false, isReady: state.isHost, isHost: state.isHost, cardCount: 0 };
}

/* ---------------------------------------------------------- seats and waiting */

export function takeSeat(index: number) {
  if (state.status === 'playing') return toast('Chờ hết ván rồi hãy ngồi vào');
  if (table.seats[index]) return;
  const player = (table.seats[index] = meAsSeat());
  table.mySeat = index;
  realtime.send({ type: 'PLAYER_TOOK_SLOT', seatIndex: index, player });
  commit();
}

export function moveSeat(to: number) {
  const from = table.mySeat;
  if (from < 0 || table.seats[to] || state.status === 'playing') return;
  applyMove(from, to);
  table.mySeat = to;
  realtime.send({ type: 'PLAYER_SWITCHED_SEAT', oldSeatIndex: from, newSeatIndex: to });
  commit();
}

const sendSeats = () => realtime.send({ type: 'SEATS_SYNC', seats: table.seats });

function applyMove(from: number, to: number) {
  table.seats[to] = table.seats[from];
  table.seats[from] = null;
}

export function addBot(index = table.seats.findIndex((s, i) => !s && i < seatCount())) {
  if (!state.isHost || index < 0 || table.seats[index]) return;
  const player: Seat = {
    id: `bot_${Date.now()}_${index}`,
    name: ['Thành Chặt Heo', 'Hoàng Xì Tố', 'Dũng Bát Giới', 'Bình Thần Bài'][index],
    roomScore: 0,
    isBot: true,
    isReady: true,
    isHost: false,
    cardCount: 0
  };
  table.seats[index] = player;
  sound.playClick();
  realtime.send({ type: 'PLAYER_TOOK_SLOT', seatIndex: index, player });
  publishRoom();
  commit();
}

export function setReady(loud = true) {
  const me = mySeat();
  if (!me) return;
  me.isReady = true;
  if (loud) sound.playClick();
  realtime.send({ type: 'PLAYER_READY_STATUS', seatIndex: table.mySeat, isReady: true });
  commit();
}

/* -------------------------------------------------------------------- dealing */

export function startMatch() {
  if (!state.isHost || state.status === 'playing' || table.dealing) return;
  const blocker = startBlocker();
  if (blocker) return toast(blocker);
  realtime.send({ type: 'START_SHUFFLE' });
  shuffle();
  commit();
}

function clearTable() {
  table.trick = null;
  table.pile = null;
  table.passed = new Set();
  table.done = [];
  table.frozen = new Set();
  table.selected = new Set();
  table.hand = [];
  table.bubbles = {};
}

function shuffle() {
  stopTimers();
  state.dialog = null;
  clearTable();
  table.dealing = 'shuffle';
  sound.playShuffle();
  later(1100, () => { table.dealing = 'deal'; sound.dealCard(); });
  later(1800, () => { table.dealing = null; if (state.isHost) deal(); });
}

function deal() {
  if (table.seats.filter(Boolean).length < 2) return; // someone left while shuffling
  const deck = shuffleDeck(createDeck()) as Card[];
  hands = [[], [], [], []];
  for (let round = 0; round < 13; round++) {
    table.seats.forEach((seat, i) => { if (seat && i < seatCount()) hands[i].push(deck.pop()!); });
  }

  const nameOf = (i: number) => table.seats[i]?.name;
  let first = table.seats.findIndex(s => s && s.id === lastWinnerId);
  let reason = `${nameOf(first)} thắng ván trước nên đánh trước`;
  isFirstTrick = !lastWinnerId;
  if (first < 0) {
    first = hands.findIndex(h => h.some(isThreeOfSpades));
    reason = `${nameOf(first)} giữ 3 bích nên đánh trước`;
  }
  if (first < 0) {
    const lowest = (sortCards(hands.flat()) as Card[])[0];
    first = hands.findIndex(h => h.includes(lowest));
    reason = `${nameOf(first)} giữ lá nhỏ nhất (${lowest.name}) nên đánh trước`;
  }

  dealId = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  realtime.send({ type: 'DEAL_HANDS', dealId, hands: hands.map(plain), startingTurn: first, startingReason: reason, isFirstTrickOfGame: isFirstTrick });
  begin(first, reason);
  publishRoom();

  const instant = hands.findIndex(h => h.length === 13 && checkInstantWin(h as never).isInstantWin);
  if (instant >= 0) {
    stopTimers();
    const why = checkInstantWin(hands[instant] as never).reason.replace('Tới Trắng: ', '');
    sound.playFanfare();
    bubble(instant, 'Tới trắng!', true);
    later(1300, () => settle(instant, why));
  }
}

function begin(first: number, reason: string) {
  state.status = 'playing';
  state.dialog = null;
  clearTable();
  step = 0;
  steppedAt = Date.now();
  table.dealing = null;
  table.hand = isWatching() ? [] : sortCards(hands[table.mySeat], table.sortBySuit) as Card[];
  table.seats.forEach((s, i) => { if (s) s.cardCount = hands[i].length; });
  toast(reason);
  setTurn(first);
}

/* ---------------------------------------------------------------------- turns */

/** Each device plays for its owner when the time is up. The host steps in when that device does not. */
const GRACE = 2500;

/** Tour: everyone of the table has a seat from the start. */
function seatTour() {
  const { tour } = state.room!;
  tour!.seats.forEach((s, i) => {
    if (table.seats[i] || !isPresent(s.id)) return;
    table.seats[i] = { ...s, isHost: false, isReady: true, roomScore: 0, cardCount: 0 };
  });
  table.mySeat = table.seats.findIndex(s => s?.id === state.user!.id);
}

function setTurn(seat: number, left = (state.room?.turnTime ?? 20) * 1000) {
  table.turn = seat;
  if (turnTimer) clearTimeout(turnTimer);
  table.turnEndsAt = left > 0 ? Date.now() + left : 0;
  if (left > 0 && seat === table.mySeat) turnTimer = setTimeout(onTimeout, left);
  else if (left > 0 && state.isHost) turnTimer = setTimeout(() => playFor(seat), left + GRACE);
  if (state.isHost && table.seats[seat]?.isBot) later(1100 + Math.random() * 700, () => botTurn(seat));
}

function onTimeout() {
  if (!isMyTurn()) return;
  if (table.trick) return pass();
  const lowest = (sortCards(table.hand) as Card[])[0];
  if (!lowest) return;
  table.selected = new Set([lowest.id]);
  play();
}

/** Host: the player is asleep or offline. Pass, or lead with the lowest card. */
function playFor(seat: number) {
  if (!state.isHost || state.status !== 'playing' || table.turn !== seat) return;
  const lowest = (sortCards(hands[seat]) as Card[])[0];
  if (table.trick) sendPass(seat);
  else if (lowest) sendPlay(seat, [lowest]);
  commit();
}

function sendPlay(seat: number, cards: Card[]) {
  realtime.send({ type: 'PLAY_CARDS', seatIndex: seat, cards: plain(cards), step });
  applyPlay(seat, cards);
}

function sendPass(seat: number) {
  realtime.send({ type: 'PASS_TURN', seatIndex: seat, step });
  applyPass(seat);
}

function botTurn(seat: number) {
  if (!state.isHost || state.status !== 'playing' || table.turn !== seat) return;
  const cards = botDecidePlay(hands[seat] as never, table.trick, isFirstTrick) as Card[] | null;
  if (cards?.length) sendPlay(seat, cards);
  else sendPass(seat);
}

export function play() {
  if (!isMyTurn() || !selection().ok) return;
  const cards = table.hand.filter(c => table.selected.has(c.id));
  sendPlay(table.mySeat, cards);
  commit();
}

export function pass() {
  if (!isMyTurn() || !table.trick) return;
  table.selected = new Set();
  sendPass(table.mySeat);
  commit();
}

/** Runs the same way on every device. */
function applyPlay(seat: number, cards: Card[]) {
  const combo = identify(cards);
  const player = table.seats[seat];
  step++;
  steppedAt = Date.now();
  sound.playCard();
  if (table.trick && beats(combo, table.trick).isChop) {
    const amount = getChopAmount(table.trick, penaltyStake(state.room?.mode ?? '', state.room?.bet ?? 1));
    const victim = table.seats[table.trick.playerIndex];
    if (player && victim) {
      player.roomScore += amount;
      victim.roomScore -= amount;
    }
    sound.playChop();
    bubble(seat, `Chặt! +${amount}`, true);
  }
  table.trick = table.pile = { ...combo, cards: sortCards(cards) as Card[], playerIndex: seat };
  isFirstTrick = false;
  const played = new Set(cards.map(c => c.id));
  hands[seat] = hands[seat].filter(c => !played.has(c.id));
  if (seat === table.mySeat) {
    table.hand = table.hand.filter(c => !played.has(c.id));
    table.selected = new Set();
  }
  if (player) player.cardCount = Math.max(0, player.cardCount - cards.length);

  if (player?.cardCount === 0) {
    sound.playWin();
    if (!table.done.length) table.seats.forEach((s, i) => { if (s?.cardCount === 13) table.frozen.add(i); });
    table.done.push(seat);
    bubble(seat, `Về ${PLACES[table.done.length - 1]}!`, true);
    if (isOver()) return endSoon();
  }
  advance();
}

const canPlay = (i: number) => (table.seats[i]?.cardCount ?? 0) > 0 && !table.frozen.has(i);

/** The first empty hand ends a count-the-cards match; otherwise play goes on until one player still holds cards. */
const isOver = () =>
  (table.done.length > 0 && state.room?.mode === COUNT_CARDS) || table.seats.filter((_, i) => canPlay(i)).length <= 1;

function endSoon() {
  if (turnTimer) clearTimeout(turnTimer);
  table.turnEndsAt = 0;
  if (state.isHost) later(900, () => settle());
}

function applyPass(seat: number) {
  step++;
  steppedAt = Date.now();
  sound.playPass();
  table.passed.add(seat);
  bubble(seat, 'Bỏ lượt');
  advance();
}

function advance() {
  const seatAfter = (from: number, ok: (i: number) => boolean) => {
    for (let step = 1; step <= seatCount(); step++) if (ok((from + step) % seatCount())) return (from + step) % seatCount();
    return -1;
  };
  const leader = table.trick?.playerIndex ?? -1;
  const next = seatAfter(table.turn, i => canPlay(i) && !table.passed.has(i) && i !== leader);
  if (next >= 0) return setTurn(next);
  // Everyone else passed: the last one to play leads a new round, or the next seat when that one is out of cards
  const from = leader < 0 ? table.turn : leader;
  table.trick = null;
  table.passed = new Set();
  setTurn(canPlay(from) ? from : seatAfter(from, canPlay));
}

/* ----------------------------------------------------------------- settlement */

/** Host only. Without `instantWinner` the order is who ran out of cards first, then who holds fewer. */
function settle(instantWinner = -1, instantReason = '') {
  if (!state.isHost || state.status !== 'playing') return;
  const place = (i: number) => {
    if (i === instantWinner) return -1;
    const at = table.done.indexOf(i);
    return at >= 0 ? at : (table.frozen.has(i) ? 200 : 100) + table.seats[i]!.cardCount;
  };
  const order = table.seats.map((_, i) => i).filter(i => table.seats[i]).sort((a, b) => place(a) - place(b));
  if (!order.length) return;
  const lines = score(
    state.room!.mode, state.room!.bet,
    order.map(i => ({ cardCount: table.seats[i]!.cardCount, cards: hands[i], frozen: table.frozen.has(i) })),
    instantReason
  );
  const results: MatchResult[] = order.map((i, n) => {
    const seat = table.seats[i]!;
    const { delta, ...line } = lines[n];
    seat.roomScore += delta;
    return { id: seat.id, name: seat.name, ...line, deltaCoins: delta, totalRoomScore: seat.roomScore };
  });
  const winner = table.seats[order[0]]!;

  finish(winner.id, results);
  realtime.send({
    type: 'MATCH_FINISHED',
    winnerId: winner.id,
    results,
    roomScores: table.seats.map(s => s && { id: s.id, roomScore: s.roomScore })
  });
  publishRoom();
}

function finish(winnerId: string, results: MatchResult[]) {
  stopTimers();
  state.status = 'finished';
  lastWinnerId = winnerId;
  lastResults = results;
  clearTable();
  table.seats.forEach(s => { if (s) Object.assign(s, { cardCount: 0, isReady: s.isBot }); });
  sound.playWin();
  Object.assign(state, { results, resultsAreHistory: false, dialog: { name: 'results' } });
}

/* --------------------------------------------------------------- catching up */

const snapshot = () => ({
  dealId, step, status: state.status, seats: table.seats, turnIndex: table.turn,
  left: table.turnEndsAt ? Math.max(1, table.turnEndsAt - Date.now()) : 0,
  trick: table.trick && { cards: plain(table.trick.cards), playerIndex: table.trick.playerIndex },
  passedSeats: [...table.passed], done: table.done, frozen: [...table.frozen],
  hands: state.status === 'playing' ? hands.map(plain) : [],
  isFirstTrick, lastWinnerId,
  results: state.status === 'finished' ? lastResults : null
});
type Snapshot = ReturnType<typeof snapshot>;

const sendState = () => { if (!table.dealing) realtime.send({ type: 'TIENLEN_STATE', ...snapshot() }); };

const outline = (s: Pick<Snapshot, 'dealId' | 'status' | 'step' | 'turnIndex' | 'seats'>) =>
  JSON.stringify([s.dealId, s.status, s.step, s.turnIndex, s.seats.map(x => x && [x.id, x.cardCount])]);

/** Takes the host's match over as it stands. */
function load(s: Snapshot) {
  stopTimers();
  const picked = table.selected;
  const isSameDeal = s.dealId === dealId;
  if (state.dialog?.name === 'results') state.dialog = null;
  clearTable();
  ({ dealId, step, isFirstTrick, lastWinnerId } = s);
  steppedAt = Date.now();
  state.status = 'playing';
  table.dealing = null;
  table.seats = s.seats;
  table.mySeat = s.seats.findIndex(x => x?.id === state.user!.id);
  hands = (s.hands as Card[][]).map(h => h.map(makeCard));
  table.hand = isWatching() ? [] : sortCards(hands[table.mySeat], table.sortBySuit) as Card[];
  if (isSameDeal) table.selected = new Set(table.hand.filter(c => picked.has(c.id)).map(c => c.id));
  table.passed = new Set(s.passedSeats);
  table.done = s.done;
  table.frozen = new Set(s.frozen);
  if (s.trick) {
    const cards = (s.trick.cards as Card[]).map(makeCard);
    table.trick = table.pile = { ...identify(cards), cards, playerIndex: s.trick.playerIndex };
  }
  setTurn(s.turnIndex, s.left);
}

/** The host said where things stand. */
function compare(s: Snapshot) {
  if (state.isHost) return;
  // A step made here a moment ago may still be on its way to the host
  const justStepped = Date.now() - steppedAt < 3000;
  if (s.status === 'playing') {
    if (outline(s) !== outline({ ...snapshot(), status: state.status })) {
      if (s.dealId === dealId && s.step < step && justStepped) return;
      return load(s);
    }
    s.seats.forEach((theirs, i) => { if (theirs) Object.assign(table.seats[i]!, { roomScore: theirs.roomScore, away: theirs.away }); });
    return;
  }
  if (state.status === 'playing') {
    if (justStepped && !s.results) return;
    table.seats = s.seats;
    if (s.results && s.dealId === dealId) return finish(s.lastWinnerId!, s.results);
    stopTimers();
    clearTable();
    state.status = s.status;
    return;
  }
  if (table.dealing) return;
  const wasReady = mySeat()?.isReady;
  const at = s.seats.findIndex(x => x?.id === state.user!.id);
  if (at < 0 && !isWatching()) return; // my chair is not known yet; checking in sorts that out
  table.seats = s.seats;
  table.mySeat = at;
  if (wasReady && !mySeat()!.isReady) setReady(false);
}

/** Is this the step that comes next? If not, the host's next report puts it right. */
function isNext(data: Message) {
  if (state.status !== 'playing') return false;
  if (data.step === step && data.seatIndex === table.turn) return true;
  if (state.isHost) sendState();
  return false;
}

function keepChair(seat: Seat) {
  seat.away = true;
  if (state.status !== 'playing') seat.isReady = false;
  if (!state.isHost) return;
  chairs.keep(seat.id, () => {
    if (!state.isHost) return;
    realtime.send({ type: 'PLAYER_LEFT_ROOM', playerId: seat.id });
    tienlen.playerLeft(seat.id);
    publishRoom();
    commit();
  });
}

/* ----------------------------------------------------------------------- hand */

export function toggleCard(id: string) {
  sound.dealCard();
  table.selected = new Set(table.selected);
  if (!table.selected.delete(id)) table.selected.add(id);
  commit();
}

export function toggleSort() {
  table.sortBySuit = !table.sortBySuit;
  table.hand = sortCards(table.hand, table.sortBySuit) as Card[];
  sound.dealCard();
  commit();
}

export function suggest() {
  const cards = findSuggestedPlay(table.hand as never, table.trick) as Card[] | null;
  if (!cards?.length) return toast('Không có bài nào chặn được');
  table.selected = new Set(cards.map(c => c.id));
  commit();
}

/* --------------------------------------------------------------------- module */

export const tienlen: GameModule = {
  tour: {
    start() {
      seatTour();
      sendSeats();
      startMatch();
    },
    outcome: () => ({ places: (lastResults ?? []).map(r => [r.id!]) })
  },
  next: () => (state.isHost ? startMatch() : setReady()),
  reset() {
    stopTimers();
    clearTable();
    hands = [[], [], [], []];
    isFirstTrick = true;
    lastWinnerId = null;
    lastResults = null;
    dealId = '';
    step = 0;
    chairs.clear();
    Object.assign(table, { seats: [null, null, null, null], mySeat: 0, turn: 0, dealing: null, bubbles: {} });
  },
  initHost() {
    if (state.room!.tour) return seatTour();
    table.seats[0] = meAsSeat();
  },
  enterSynced(data) {
    const s = data as unknown as Snapshot;
    if (s.status === 'playing') load(s);
    table.seats = s.seats;
    lastWinnerId = s.lastWinnerId;
    table.mySeat = table.seats.findIndex(s => s?.id === state.user!.id);
    if (table.mySeat < 0 && state.status !== 'playing' && !state.viewer && !state.room!.tour) {
      const free = table.seats.findIndex((s, i) => !s && i < seatCount());
      if (free >= 0) takeSeat(free);
    }
    if (!state.room!.tour) addChat('Phòng', isWatching() ? 'Bàn đang chơi hoặc đã đủ người, bạn đang xem.' : state.status === 'playing' ? 'Bạn đã trở lại ván đang chơi.' : 'Bạn đã ngồi vào bàn. Bấm Sẵn sàng khi muốn chơi.');
  },
  syncPayload: snapshot,
  beat: () => (table.dealing ? null : { type: 'TIENLEN_STATE', ...snapshot() }),
  players: () => table.seats.filter(Boolean) as Seat[],
  admit(player) {
    const seated = table.seats.find(s => s?.id === player.id);
    if (seated) delete seated.away;
    chairs.back(player.id);
    if (seated && state.status === 'playing') return sendState();
    if (state.status === 'playing' || table.dealing) return; // watching until the next match
    if (!state.room!.tour && !table.seats.some(s => s?.id === player.id)) {
      const free = table.seats.findIndex((s, i) => !s && i < seatCount());
      if (free >= 0) table.seats[free] = player as Seat;
      publishRoom();
    }
    sendSeats();
  },
  playerLeft(id, mayReturn) {
    const index = table.seats.findIndex(s => s?.id === id);
    if (index < 0) return;
    if (mayReturn) return keepChair(table.seats[index]!);
    chairs.back(id);
    table.seats[index] = null;
    if (state.status !== 'playing') return;
    table.done = table.done.filter(i => i !== index);
    table.frozen.delete(index);
    if (isOver()) {
      endSoon();
    } else if (table.turn === index) {
      advance(); // do not leave the table waiting for someone who is gone
    }
  },
  hostChanged() {
    const me = mySeat();
    if (state.isHost && me) me.isReady = true;
    chairs.clear();
    if (!state.isHost) return;
    table.seats.forEach(s => { if (s?.away) keepChair(s); });
    if (state.status !== 'playing') return;
    if (isOver()) return settle();
    // The new host now plays for the bots and watches the clock
    setTurn(table.turn);
  },
  handlers: {
    SEATS_SYNC(data) {
      if (state.isHost || state.status === 'playing' || table.dealing) return;
      table.seats = data.seats;
      table.mySeat = table.seats.findIndex(s => s?.id === state.user?.id);
    },
    PLAYER_TOOK_SLOT({ seatIndex, player }: Message) {
      const holder = table.seats[seatIndex];
      if (holder && holder.id !== player.id) {
        // Two people took the same chair: the host finds the second one another
        if (state.isHost) tienlen.admit(player);
        return;
      }
      table.seats[seatIndex] = player;
      publishRoom();
      addChat('Phòng', `${player.name} đã ngồi vào bàn.`);
    },
    PLAYER_SWITCHED_SEAT(data) {
      applyMove(data.oldSeatIndex, data.newSeatIndex);
    },
    PLAYER_READY_STATUS(data) {
      const seat = table.seats[data.seatIndex];
      if (seat) seat.isReady = data.isReady;
    },
    START_SHUFFLE() { if (!state.isHost) shuffle(); },
    TIENLEN_STATE: data => compare(data as unknown as Snapshot),
    DEAL_HANDS(data) {
      if (state.isHost) return;
      stopTimers();
      hands = (data.hands as Card[][]).map(h => h.map(makeCard));
      isFirstTrick = data.isFirstTrickOfGame;
      dealId = data.dealId;
      begin(data.startingTurn, data.startingReason);
    },
    PLAY_CARDS(data) {
      const cards = (data.cards as Card[]).map(makeCard);
      if (!isNext(data)) return;
      if (state.isHost) {
        // The host's table counts: only cards this player holds, and only when they beat the ones on the table
        const held = new Set(hands[data.seatIndex].map(c => c.id));
        if (!cards.every(c => held.has(c.id)) || !beats(identify(cards), table.trick).canBeat) return sendState();
      }
      applyPlay(data.seatIndex, cards);
    },
    PASS_TURN(data) {
      if (isNext(data)) applyPass(data.seatIndex);
    },
    MATCH_FINISHED(data) {
      if (state.isHost) return;
      (data.roomScores as ({ id: string; roomScore: number } | null)[]).forEach((item, i) => {
        const seat = table.seats[i];
        if (item && seat?.id === item.id) seat.roomScore = item.roomScore;
      });
      finish(data.winnerId, data.results);
    }
  }
};

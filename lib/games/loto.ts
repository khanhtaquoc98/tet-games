'use client';

import { sound } from '../engine/audio.js';
import { chantFor } from '../engine/chant';
import { LOTO_SHEETS, LotoTracker, createLotoPool, getSheetById } from '../engine/loto.js';
import { publishRoom } from '../app';
import { realtime } from '../realtime';
import { addChat, commit, isPresent, state, toast } from '../store';
import { Chairs } from './chairs';
import type { GameModule, LotoPlayer, MatchResult } from '../types';

const tracker = new LotoTracker();
type Row = { sheetId: string; rowIndex: number; numbers: number[] };
type Timer = ReturnType<typeof setTimeout> | null;

/** Loto part of the state. Read it in components that already call `useApp()`. */
export const table = {
  players: [] as LotoPlayer[],
  drawn: [] as number[],
  marked: new Set<number>(),
  autoMark: false,
  voice: true,
  paused: false,
  tv: false, // this device is the room's shared screen and holds no ticket
  alert: null as { id: number; text: string } | null // the TV's big banner
};

let pool: number[] = []; // host only
const chairs = new Chairs();
const hasSeat = (players: LotoPlayer[], max: number) => players.length < max;
let matchId: string | null = null; // tells a missed match apart from a missed ball
let syncRequestedAt = 0;
let drawTimer: Timer = null;
let startTimer: Timer = null;
let botTimer: Timer = null;
let alertTimer: Timer = null;

function stopTimers() {
  [drawTimer, startTimer, botTimer].forEach(t => t && clearTimeout(t));
  drawTimer = startTimer = botTimer = null;
}

export const isDrawn = (n: number): boolean => tracker.drawn.has(n);
export const myPlayer = () => table.players.find(p => p.id === state.user?.id) ?? null;

/** With a TV in the room, a phone is only its owner's ticket, and silent. */
export const isTicketOnly = () => !!state.room?.tvId && !table.tv;

const isMarked = (row: Row) => row.numbers.every(n => table.marked.has(n));
const winningRows = (sheetIds: string[]) => tracker.winningRows(sheetIds) as Row[];

/** My rows that are complete and marked, so I can shout. */
export const myWins = () =>
  state.status === 'waiting' ? [] : winningRows(myPlayer()?.sheetIds ?? []).filter(isMarked);

/** Numbers that complete a row, judged only by my own marks: a missed number is mine to find. */
export function myWaiting(): number[] {
  const missing = (myPlayer()?.sheetIds ?? []).flatMap(id => getSheetById(id).grid.map((row: number[]) =>
    row.filter(n => n && !table.marked.has(n))));
  return [...new Set(missing.filter(row => row.length === 1).map(row => row[0]))].sort((a, b) => a - b);
}

// A phone may drop the page mid-match; the marks made by hand come back with it
const MARKS_KEY = 'loto_marks_v1';
function saveMarks() {
  try { localStorage.setItem(MARKS_KEY, JSON.stringify({ matchId, numbers: [...table.marked] })); } catch {}
}
function savedMarks(): number[] {
  try {
    const saved = JSON.parse(localStorage.getItem(MARKS_KEY) || 'null');
    return matchId && saved?.matchId === matchId ? saved.numbers.filter(isDrawn) : [];
  } catch {
    return [];
  }
}

function setDrawn(numbers: number[]) {
  table.drawn = [...numbers];
  tracker.reset();
  numbers.forEach(n => tracker.draw(n));
  refreshWaiting();
}

/** "Cân": one number away from Kinh. Everyone derives it from the drawn numbers, so all screens agree. */
function refreshWaiting() {
  return table.players.filter(p => {
    const before = p.waitingNumbers ?? [];
    p.waitingNumbers = tracker.waitingNumbers(p.sheetIds) as number[];
    return p.waitingNumbers.some(n => !before.includes(n));
  });
}

function announce(text: string, spoken = text) {
  if (!table.tv) return;
  table.alert = { id: Date.now(), text };
  if (alertTimer) clearTimeout(alertTimer);
  alertTimer = setTimeout(() => { table.alert = null; commit(); }, 3800);
  if (table.voice) sound.speak(spoken);
}

const freeSheet = () => {
  const taken = new Set(table.players.flatMap(p => p.sheetIds));
  return LOTO_SHEETS.find(s => !taken.has(s.id));
};

function addMe() {
  const { id, name } = state.user!;
  const me: LotoPlayer = {
    id, name,
    isHost: state.isHost,
    isBot: false,
    roomScore: 0,
    sheetIds: [(freeSheet() ?? LOTO_SHEETS[0]).id],
    waitingNumbers: []
  };
  table.players.push(me);
  realtime.send({ type: 'LOTO_PLAYER_JOINED', player: me });
}

/** Tour: everyone of the table holds a ticket from the start. */
function seatTour() {
  const { tour } = state.room!;
  tour!.seats.filter(s => isPresent(s.id) && !table.players.some(p => p.id === s.id)).forEach(s => {
    table.players.push({ ...s, isHost: false, roomScore: 0, sheetIds: [(freeSheet() ?? LOTO_SHEETS[0]).id], waitingNumbers: [] });
  });
}

const sendRoster = () => realtime.send({ type: 'LOTO_ROSTER_SYNC', players: table.players });

function becomeTv() {
  table.tv = true;
  state.room!.tvId = state.user!.id;
  table.players = table.players.filter(p => p.id !== state.user!.id);
  realtime.send({ type: 'LOTO_TV_MODE', playerId: state.user!.id, on: true });
  setUrl();
}

/** Reloading a TV brings it back as the TV. */
function setUrl() {
  if (window.location.pathname.startsWith('/room/')) {
    window.history.replaceState(null, '', `/room/${state.room!.id}${table.tv ? '?tv=1' : ''}`);
  }
}

/* ------------------------------------------------------------------ actions */

export function toggleTv() {
  if (state.status === 'playing') return toast('Đang quay số. Hết ván rồi hãy bật hoặc tắt TV.');
  if (table.tv) {
    if (!hasSeat(table.players, state.room!.maxPlayers)) return toast('Phòng đã đủ người chơi, máy này chưa nhận vé được.');
    table.tv = false;
    state.room!.tvId = null;
    realtime.send({ type: 'LOTO_TV_MODE', playerId: state.user!.id, on: false });
    addMe();
    setUrl();
  } else if (state.room!.tvId) {
    return toast('Phòng này đã có một màn hình TV');
  } else {
    becomeTv();
  }
  publishRoom();
  commit();
}

export function pickSheet(sheetId: string) {
  const me = myPlayer();
  if (!me || state.status === 'playing') return;
  const owner = table.players.find(p => p !== me && p.sheetIds.includes(sheetId));
  if (owner) return toast(`${owner.name} đã chọn tờ này`);
  let ids = [...me.sheetIds];
  if (ids.includes(sheetId)) {
    if (ids.length === 1) return toast('Cần giữ ít nhất 1 tờ vé');
    ids = ids.filter(id => id !== sheetId);
  } else {
    if (ids.length >= (state.room!.maxSheets || 2)) ids.shift(); // swap out the oldest
    ids.push(sheetId);
  }
  sound.playClick();
  me.sheetIds = ids;
  realtime.send({ type: 'LOTO_SELECT_SHEETS', playerId: me.id, sheetIds: ids });
  commit();
}

export function addBot() {
  if (!state.isHost || state.status === 'playing') return;
  if (table.players.length >= state.room!.maxPlayers) return toast('Phòng đã đủ người');
  const sheet = freeSheet();
  if (!sheet) return toast('Cả 16 tờ vé đã có người chọn');
  const names = ['Cô Ba Sài Gòn', 'Chú Tư Lô Tô', 'Bé Đào', 'Anh Bảy Tài Lộc', 'Thím Năm'];
  const i = table.players.length;
  table.players.push({
    id: `loto_bot_${Date.now()}_${i}`,
    name: names[i % names.length],
    isHost: false,
    isBot: true,
    roomScore: 0,
    sheetIds: [sheet.id],
    waitingNumbers: []
  });
  sound.playClick();
  sendRoster();
  publishRoom();
  commit();
}

export function startMatch() {
  if (!state.isHost || state.status === 'playing') return;
  stopTimers();
  sound.playFanfare();
  state.status = 'playing';
  state.dialog = null;
  pool = createLotoPool();
  table.marked = new Set();
  table.paused = false;
  setDrawn([]);
  if (table.voice && !isTicketOnly() && sound.vietnameseVoice() === false) {
    toast('Máy này không có giọng đọc tiếng Việt nên chỉ có tiếng chuông');
  }
  matchId = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  realtime.send({ type: 'LOTO_GAME_STARTED', matchId, players: table.players });
  publishRoom();
  addChat('Phòng', 'Ván mới bắt đầu.');
  startTimer = setTimeout(() => { drawNext(); scheduleDraws(); }, 1100);
  commit();
}

function scheduleDraws() {
  if (drawTimer) clearInterval(drawTimer);
  drawTimer = null;
  const seconds = state.room?.drawInterval ?? 10;
  if (!state.isHost || state.status !== 'playing' || seconds <= 0 || table.paused) return;
  drawTimer = setInterval(drawNext, seconds * 1000);
}

export function togglePause() {
  table.paused = !table.paused;
  scheduleDraws();
  commit();
}

/** Host: end a match nobody won. Points stay as they were. */
export function stopMatch() {
  if (!state.isHost || state.status !== 'playing') return;
  stopTimers();
  realtime.send({ type: 'LOTO_MATCH_STOPPED' });
  state.status = 'finished';
  backToPicking();
}

/** Calling by hand restarts the countdown, so two numbers never come right after each other. */
export function callNext() {
  drawNext();
  scheduleDraws();
}

export const isPoolEmpty = () => table.drawn.length >= 90;

export function drawNext() {
  if (!state.isHost || state.status !== 'playing') return;
  const number = pool.shift();
  if (number === undefined) {
    stopTimers();
    // A tour cannot wait for someone who fell asleep over a full ticket
    if (state.room?.tour) startTimer = setTimeout(() => { nobodyWon(); commit(); }, 20000);
    return toast('Đã gọi hết 90 số');
  }
  applyBall(number);
  // `seq` lets clients notice a missed ball and ask for the full state only then
  realtime.send({ type: 'LOTO_BALL_DRAWN', matchId, seq: table.drawn.length, number });
  checkBots();
  commit();
}

function applyBall(number: number) {
  if (!tracker.draw(number)) return;
  table.drawn = [...table.drawn, number];
  if (table.autoMark) table.marked.add(number);
  // With a TV in the room only the TV calls out, not every phone at once
  if (!isTicketOnly()) sound.playLotoBall((table.voice ? chantFor(number, state.room?.drawInterval ?? 10) : []) as never[]);
  const newlyWaiting = refreshWaiting();
  if (newlyWaiting.length) {
    const names = newlyWaiting.map(p => p.name).join(', ');
    addChat('Phòng', `${names} đang cân.`);
    announce(`${names} đang cân!`, `${names} đang cân`);
  }
}

function checkBots() {
  if (botTimer) return;
  for (const bot of table.players.filter(p => p.isBot)) {
    const win = winningRows(bot.sheetIds)[0];
    if (!win) continue;
    // People get 1.6s to shout first when both complete a row on the same number
    botTimer = setTimeout(() => {
      botTimer = null;
      settle(bot.id, win);
      commit();
    }, 1600);
    return;
  }
}

export function tapNumber(number: number) {
  if (state.status !== 'playing') return;
  if (!isDrawn(number)) {
    sound.playPass();
    return toast(`Số ${number} chưa được gọi`);
  }
  if (table.autoMark) return; // already marked
  sound.dealCard();
  if (!table.marked.delete(number)) table.marked.add(number);
  saveMarks();
  commit();
}

export function setAutoMark(on: boolean) {
  table.autoMark = on;
  if (on) table.drawn.forEach(n => table.marked.add(n));
  saveMarks();
  commit();
}

export function setVoice(on: boolean) {
  table.voice = on;
  if (!on) sound.hush();
  commit();
}

export function shoutKinh() {
  const me = myPlayer();
  const row = myWins()[0];
  if (!me || !row || state.status !== 'playing') return;
  if (state.isHost) {
    settle(me.id, row);
  } else {
    sound.playFanfare();
    realtime.send({ type: 'LOTO_CLAIM_KINH', playerId: me.id, sheetId: row.sheetId, rowIndex: row.rowIndex });
  }
  commit();
}

/** Host only. */
function settle(winnerId: string, row: Row) {
  const winner = table.players.find(p => p.id === winnerId);
  if (!state.isHost || state.status !== 'playing' || !winner) return;
  stopTimers();
  state.status = 'finished';
  let pot = 0;
  const results: MatchResult[] = table.players.filter(p => p !== winner).map(p => {
    const loss = p.sheetIds.length * state.room!.bet;
    p.roomScore -= loss;
    pot += loss;
    return {
      id: p.id,
      name: p.name,
      rankName: 'Thua',
      metricText: `${p.sheetIds.length} tờ vé`,
      deltaCoins: -loss,
      totalRoomScore: p.roomScore,
      details: []
    };
  });
  winner.roomScore += pot;
  results.unshift({
    id: winner.id,
    name: winner.name,
    rankName: 'Kinh',
    metricText: row.numbers.join(', '),
    deltaCoins: pot,
    totalRoomScore: winner.roomScore,
    details: [`Tờ ${getSheetById(row.sheetId).colorLabel}`]
  });
  realtime.send({ type: 'LOTO_MATCH_FINISHED', winnerName: winner.name, results, players: table.players });
  publishRoom();
  finish(winner.name, results);
}

function nobodyWon() {
  if (!state.isHost || state.status !== 'playing') return;
  const results = table.players.map((p): MatchResult => ({ name: p.name, rankName: 'Không kinh', metricText: 'hết 90 số', deltaCoins: 0, totalRoomScore: p.roomScore, details: [] }));
  realtime.send({ type: 'LOTO_MATCH_FINISHED', winnerName: '', results, players: table.players });
  finish('', results);
}

function finish(winnerName: string, results: MatchResult[]) {
  state.status = 'finished';
  sound.hush();
  if (!winnerName) return void Object.assign(state, { results, resultsAreHistory: false });
  sound.playFanfare();
  announce(`${winnerName} kinh rồi!`, `${winnerName} kinh rồi`);
  addChat('Phòng', `${winnerName} kinh, được ${results[0]?.deltaCoins ?? 0} điểm.`);
  Object.assign(state, { results, resultsAreHistory: false });
  const show = () => { state.dialog = { name: 'results' }; };
  if (!table.tv) return show();
  // On the TV the winner's name fills the screen first
  startTimer = setTimeout(() => { show(); commit(); }, 3800);
}

/** Clear the table and go back to choosing tickets. */
export function backToPicking() {
  if (state.status === 'playing') return;
  sound.hush();
  state.status = 'waiting';
  table.marked = new Set();
  setDrawn([]);
  publishRoom();
  commit();
}

function keepChair(player: LotoPlayer) {
  player.away = true;
  if (!state.isHost) return;
  chairs.keep(player.id, () => {
    if (!state.isHost) return;
    realtime.send({ type: 'PLAYER_LEFT_ROOM', playerId: player.id });
    loto.playerLeft(player.id);
    publishRoom();
    commit();
  });
}

function requestResync() {
  if (state.isHost || Date.now() - syncRequestedAt < 1500) return;
  syncRequestedAt = Date.now();
  realtime.send({ type: 'REQUEST_TABLE_SYNC', requesterId: state.user!.id });
}

/* ------------------------------------------------------------------- module */

export const loto: GameModule = {
  tour: {
    start() {
      seatTour();
      startMatch();
    },
    outcome() {
      const winner = state.results?.[0]?.id;
      return { places: [[winner ?? 'nobody'], table.players.filter(p => p.id !== winner).map(p => p.id)] };
    }
  },
  next: backToPicking,
  reset() {
    stopTimers();
    chairs.clear();
    sound.hush();
    pool = [];
    matchId = null;
    syncRequestedAt = 0;
    Object.assign(table, { players: [], marked: new Set(), paused: false, tv: false, alert: null });
    setDrawn([]);
  },
  initHost() {
    table.tv = state.room!.tvId === state.user!.id;
    if (state.room!.tour) seatTour();
    else if (!table.tv) addMe();
  },
  enterSynced(data, { tv }) {
    // Catching up inside the same match keeps the numbers the player already marked
    const isSameMatch = !!data.lotoMatchId && data.lotoMatchId === matchId;
    matchId = data.lotoMatchId ?? null;
    table.paused = !!data.lotoPaused;
    table.players = data.lotoPlayers ?? [];
    setDrawn(data.lotoDrawnNumbers ?? []);
    table.marked = new Set(isSameMatch ? [...table.marked].filter(isDrawn) : savedMarks());
    if (tv || table.tv) becomeTv();
    else if (!myPlayer() && !state.viewer && !state.room!.tour) addMe();
    if (table.autoMark) table.drawn.forEach(n => table.marked.add(n));
    refreshWaiting();
  },
  syncPayload: () => ({ lotoPlayers: table.players, lotoDrawnNumbers: table.drawn, lotoMatchId: matchId, lotoPaused: table.paused, lotoResults: state.status === 'finished' ? state.results : null }),
  isFull: (data, id) => {
    const players = (data.lotoPlayers ?? []) as LotoPlayer[];
    return !hasSeat(players, data.room.maxPlayers) && !players.some(p => p.id === id);
  },
  beat: () => ({ type: 'LOTO_BEAT', status: state.status, matchId, seq: table.drawn.length, paused: table.paused }),
  players: () => table.players,
  admit(player) {
    const seated = table.players.find(p => p.id === player.id);
    if (!seated && state.room!.tour) return; // back in the next round
    if (!seated && !hasSeat(table.players, state.room!.maxPlayers)) {
      sendRoster();
      return false;
    }
    if (seated) delete seated.away;
    chairs.back(player.id);
    loto.handlers.LOTO_PLAYER_JOINED({ type: 'LOTO_PLAYER_JOINED', player });
    // The ticket may have been swapped while the host could not hear it
    const known = table.players.find(p => p.id === player.id)!;
    const wanted = (player as LotoPlayer).sheetIds;
    const taken = table.players.some(p => p !== known && p.sheetIds.some(id => wanted.includes(id)));
    if (state.status !== 'playing' && !taken) known.sheetIds = wanted;
    sendRoster();
  },
  playerLeft(id, mayReturn) {
    const player = table.players.find(p => p.id === id);
    if (player && mayReturn) return keepChair(player);
    chairs.back(id);
    table.players = table.players.filter(p => p.id !== id);
    if (state.room?.tvId === id) state.room.tvId = null; // phones get the full screen back
  },
  hostChanged() {
    chairs.clear();
    if (!state.isHost) return stopTimers();
    table.players.filter(p => p.away).forEach(keepChair);
    if (state.status !== 'playing') return;
    // The remaining balls lived on the previous host: carry on with the undrawn numbers
    pool = createLotoPool().filter((n: number) => !isDrawn(n));
    scheduleDraws();
  },
  reconnected: requestResync,
  handlers: {
    TABLE_SYNC_REPLY(data) {
      if (state.isHost || !syncRequestedAt || data.targetId !== state.user?.id) return;
      syncRequestedAt = 0;
      const wasPlaying = state.status === 'playing';
      Object.assign(state.room!, data.room);
      state.status = data.gameStatus;
      const missedTheEnd = wasPlaying && data.gameStatus === 'finished' && data.lotoResults;
      loto.enterSynced(data, { tv: false });
      if (missedTheEnd) finish(data.lotoResults[0].name, data.lotoResults);
    },
    LOTO_BEAT(data) {
      if (state.isHost) return;
      table.paused = data.paused;
      const playing = state.status === 'playing';
      // Going back to choosing tickets is everyone's own button, so only a running match has to agree
      if (data.status === 'playing' ? !playing || data.matchId !== matchId || data.seq !== table.drawn.length : playing) requestResync();
    },
    LOTO_PLAYER_JOINED({ player }) {
      if (table.players.some(p => p.id === player.id)) return;
      if (state.isHost && !hasSeat(table.players, state.room!.maxPlayers)) {
        sendRoster();
        return realtime.send({ type: 'ROOM_FULL', targetId: player.id });
      }
      if (state.isHost) {
        // Two people arriving together may both have grabbed the first free ticket
        const taken = table.players.some(p => p.sheetIds.includes(player.sheetIds[0]));
        const free = freeSheet();
        if (taken && free) player.sheetIds = [free.id];
      }
      table.players.push(player);
      addChat('Phòng', `${player.name} đã vào phòng.`);
      if (state.isHost) {
        sendRoster();
        publishRoom();
      }
      refreshWaiting();
    },
    LOTO_TV_MODE(data) {
      if (data.on) {
        state.room!.tvId = data.playerId;
        table.players = table.players.filter(p => p.id !== data.playerId);
      } else if (state.room!.tvId === data.playerId) {
        state.room!.tvId = null;
      }
      publishRoom();
    },
    LOTO_ROSTER_SYNC(data) {
      table.players = data.players;
      refreshWaiting();
    },
    LOTO_SELECT_SHEETS(data) {
      const player = table.players.find(p => p.id === data.playerId);
      if (player) player.sheetIds = data.sheetIds;
    },
    LOTO_GAME_STARTED(data) {
      if (state.isHost) return;
      sound.playFanfare();
      state.status = 'playing';
      state.dialog = null;
      matchId = data.matchId;
      table.players = data.players;
      table.marked = new Set();
      setDrawn([]);
      addChat('Phòng', 'Ván mới bắt đầu.');
    },
    LOTO_BALL_DRAWN(data) {
      if (state.isHost) return;
      if (data.matchId !== matchId) return requestResync(); // missed the start of this match
      if (state.status !== 'playing' || data.seq <= table.drawn.length) return; // late or duplicate
      if (data.seq > table.drawn.length + 1) return requestResync(); // missed at least one ball
      applyBall(data.number);
    },
    LOTO_CLAIM_KINH(data) {
      if (!state.isHost) return;
      // Checked against the host's own draws and the ticket the host knows this player holds
      const player = table.players.find(p => p.id === data.playerId);
      const row = player && winningRows(player.sheetIds)
        .find(r => r.sheetId === data.sheetId && r.rowIndex === data.rowIndex);
      if (row) settle(data.playerId, row);
    },
    LOTO_MATCH_STOPPED() {
      if (state.isHost) return;
      state.status = 'finished';
      backToPicking();
      toast('Chủ phòng đã dừng ván này');
    },
    LOTO_MATCH_FINISHED(data) {
      if (state.isHost) return;
      table.players = data.players;
      finish(data.winnerName, data.results);
    }
  }
};

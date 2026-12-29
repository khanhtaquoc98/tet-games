'use client';

import { sound } from './engine/audio.js';
import { GAMES, typeOfCode } from './catalog';
import { realtime } from './realtime';
import { addChat, commit, state, toast } from './store';
import type { GameModule, GameType, Message, Player, Room, RoomConfig, User } from './types';

const SESSION_KEY = 'chat_heo_auth_session_v2';

let game: GameModule | null = null;

/** Filled in by the tour, which is only downloaded by people who enter one. */
export const tourHooks = { rename: (_name: string) => {}, chat: (_text: string) => {}, stopTable: (_id: string) => {}, end: () => {} };

const loaders: Record<GameType, () => Promise<GameModule>> = {
  loto: async () => (await import('./games/loto')).loto,
  tienlen: async () => (await import('./games/tienlen')).tienlen,
  binh: async () => (await import('./games/binh')).game,
  catte: async () => (await import('./games/catte')).game,
  poker: async () => (await import('./games/poker')).game,
  baucua: async () => (await import('./games/baucua')).game,
  cangua: async () => (await import('./games/cangua')).game,
  oanquan: async () => (await import('./games/oanquan')).game,
  caro: async () => (await import('./games/caro')).game,
  cotuong: async () => (await import('./games/cotuong')).game,
  covua: async () => (await import('./games/covua')).game
};
const loadGame = (type: GameType) => (loaders[type] ?? loaders.tienlen)();

/* ------------------------------------------------------------------ identity */

function cleanName(raw: string) {
  const name = raw.trim().replace(/\s+/g, ' ').slice(0, 18);
  if (name.length < 2) throw new Error('Tên cần ít nhất 2 ký tự.');
  return name;
}

function saveUser(user: User) {
  state.user = user;
  try {
    // Session storage first: two tabs of one browser can be two different players
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(user));
    localStorage.setItem(SESSION_KEY, JSON.stringify(user));
  } catch {}
}

/**
 * A link opened in a second tab finds the first tab's saved player. Two devices with one identity
 * ignore each other, so the second tab becomes a new player with the same name.
 */
async function claimIdentity(user: User): Promise<User> {
  if (typeof BroadcastChannel === 'undefined') return user;
  const tabs = new BroadcastChannel('chat-heo-identity');
  let taken = false;
  tabs.onmessage = ev => { if (ev.data?.taken === user.id) taken = true; };
  tabs.postMessage({ ask: user.id });
  await new Promise(r => setTimeout(r, 120));
  tabs.onmessage = ev => { if (ev.data?.ask && ev.data.ask === state.user?.id) tabs.postMessage({ taken: ev.data.ask }); };
  return taken ? { ...user, id: newId() } : user;
}

const newId = () => `u_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;

let started = false;

export async function start() {
  if (started) return;
  started = true;
  realtime.onRooms = rooms => { state.rooms = rooms; commit(); };
  realtime.onMessage = receive;
  realtime.onReconnect = refreshRoom;
  realtime.stamp = () => (state.isHost && state.room ? { term: state.room.term ?? 0 } : {});
  setInterval(watchHost, 2000);
  setInterval(() => {
    const beat = state.isHost && state.phase === 'joined' && realtime.presence.length > 1 && game?.beat?.();
    if (beat) realtime.send(beat);
  }, 4000);
  realtime.onPresence = () => {
    const known = new Set(game?.players().map(p => p.id));
    const isMissing = (id: string) => id !== state.user?.id && id !== state.room?.tvId && !known.has(id);
    if (state.isHost && realtime.presence.some(p => isMissing(p.id))) callTheRoll();
    updateTrouble();
  };
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshRoom(); });
  let saved: User | null = null;
  for (const store of ['sessionStorage', 'localStorage'] as const) {
    try {
      const user = JSON.parse(window[store].getItem(SESSION_KEY) || 'null');
      if (user?.id && user.name) { saved = user; break; }
    } catch {}
  }
  const user = await claimIdentity(saved ?? { id: '' } as User);
  if (saved) {
    if (user.id === saved.id) saveUser(user);
    else {
      state.user = user;
      try { sessionStorage.setItem(SESSION_KEY, JSON.stringify(user)); } catch {}
    }
  }
  state.ready = true;
  commit();
  if (state.user) void realtime.connectLobby(state.user);

  // pagehide rather than beforeunload: iOS Safari never fires the latter
  // Capture: before Supabase closes the connection in its own listener
  window.addEventListener('pagehide', () => sayGoodbye(true), true);
  // Restored from the back/forward cache after we announced leaving: enter again cleanly
  window.addEventListener('pageshow', e => { if (e.persisted) window.location.reload(); });
}

export function login(username: string) {
  const name = cleanName(username);
  saveUser({ id: newId(), username: name, name, provider: 'guest', isAuthenticated: true });
  commit();
  void realtime.connectLobby(state.user!);
}

/** Changes my name. Points in the room are untouched. */
export function updateProfile(username: string) {
  const name = cleanName(username);
  saveUser({ ...state.user!, username: name, name });
  applyProfile(state.user!);
  if (state.tour) tourHooks.rename(name);
  realtime.updateMe(state.user!);
  commit();
}

function applyProfile({ id, name }: Pick<Player, 'id' | 'name'>) {
  if (!state.room || !name) return;
  if (state.room.hostId === id) state.room.hostName = name;
  const player = game?.players().find(p => p.id === id);
  if (player) player.name = name;
  publishRoom();
}

export function toggleMute() {
  state.muted = sound.toggleMute();
  commit();
}

/* --------------------------------------------------------------------- rooms */

/** Tables of a tour are reached through the tour. */
export const inviteCode = () => state.tour?.code ?? state.room?.id ?? '';
export const inviteUrl = () => `${window.location.origin}/room/${inviteCode()}`;

export function publishRoom() {
  const { room, user } = state;
  if (!state.isHost || !room || !user || room.tour) return;
  if (room.isPrivate) return realtime.unpublishRoom(room.id);
  realtime.publishRoom({
    id: room.id,
    name: room.name,
    gameType: room.gameType,
    hostId: user.id,
    hostName: user.name,
    bet: room.bet,
    mode: room.mode,
    maxPlayers: room.maxPlayers,
    playerCount: Math.max(1, game?.players().length ?? 1),
    isPrivate: false,
    status: state.status
  });
}

function resetRoom() {
  stopCheckIn();
  hostHeard();
  game?.reset();
  game = null;
  Object.assign(state, {
    room: null, isHost: false, viewer: false, status: 'waiting', phase: 'idle', results: null, dialog: null, trouble: null,
    ...(!state.tour && { chat: [], unread: 0 })
  });
}

// Entering and leaving run one after another, so a quick back-and-forth cannot interleave
let queue: Promise<unknown> = Promise.resolve();
const enqueue = <T>(job: () => Promise<T>): Promise<T> => {
  const run = queue.then(job, job);
  queue = run.catch(() => {});
  return run;
};

/** Returns the new room's code. */
export function createRoom(gameType: GameType, config: RoomConfig, asTv: boolean) {
  wanted = null;
  return enqueue(async () => {
    const user = state.user!;
    resetRoom();
    const id = `${GAMES[gameType].prefix}-${Math.floor(1000 + Math.random() * 9000)}`;
    const room: Room = {
      ...config,
      id,
      gameType,
      hostId: user.id,
      hostName: user.name,
      tvId: asTv ? user.id : null,
      term: 0
    };
    const [module] = await Promise.all([
      loadGame(gameType),
      realtime.joinRoom(id, { id: user.id, name: user.name, isHost: true, room })
    ]);
    game = module;
    Object.assign(state, { room, isHost: true, phase: 'joined' });
    game.reset();
    game.initHost();
    publishRoom();
    if (realtime.isRoomOffline) toast('Không kết nối được máy chủ. Máy khác chưa thể vào phòng này.');
    commit();
    return id;
  });
}

export function joinRoom(rawCode: string, tv = false, viewer = false) {
  const code = rawCode.trim().toUpperCase();
  wanted = code;
  return enqueue(async () => {
    const user = state.user;
    if (!user || state.room?.id === code) return;
    resetRoom();
    state.viewer = viewer;
    state.phase = 'joining';
    commit();

    let reply: Message | null = null;
    onSync = data => { if (!data.targetId || data.targetId === user.id) reply = data; };
    [game] = await Promise.all([
      loadGame(typeOfCode(code)),
      realtime.joinRoom(code, { id: user.id, name: user.name, isHost: false })
    ]);
    // Ask again and again: on mobile networks a request or its reply can get lost. Keep going for
    // longer while the host is listed in the room, because then only its connection is asleep
    const hostIsListed = () => realtime.presence.some(p => p.isHost && p.id !== user.id);
    for (let attempt = 0; !reply && wanted === code && attempt < (hostIsListed() ? 16 : 4); attempt++) {
      realtime.send({ type: 'REQUEST_TABLE_SYNC', requesterId: user.id });
      for (let waited = 0; !reply && waited < 1400; waited += 60) await new Promise(r => setTimeout(r, 60));
      if (realtime.isRoomOffline) break; // no server: asking again cannot help
    }
    onSync = null;

    const data = reply as Message | null;
    if (!data?.room || wanted !== code) {
      const phase = wanted !== code ? 'idle' : realtime.isRoomOffline ? 'offline' : hostIsListed() ? 'silent' : 'notfound';
      await realtime.leaveRoom();
      if (phase === 'notfound') realtime.forgetRoom(code);
      resetRoom();
      state.phase = phase;
      commit();
      return;
    }

    game = await loadGame(data.room.gameType);
    if (!tv && !viewer && game.isFull?.(data, user.id)) return turnAway();
    sitDown(data, tv);
  });
}

function sitDown(data: Message, tv: boolean) {
  game!.reset();
  hostHeard();
  Object.assign(state, {
    room: data.room,
    isHost: data.room.hostId === state.user!.id,
    status: data.gameStatus || 'waiting',
    phase: 'joined'
  });
  game!.enterSynced(data, { tv });
  checkIn();
  commit();
}

/**
 * Enter a table of a tour. Whoever is first in line opens it when nobody answers, so it does not
 * matter who comes first or whether the one who opened it is gone. Viewers just keep asking.
 */
export function enterTable(room: Room, line: number | null) {
  wanted = room.id;
  return enqueue(async () => {
    const user = state.user;
    if (!user || wanted !== room.id || state.room?.id === room.id) return;
    if (state.phase !== 'idle') await goAway();
    state.viewer = line === null;
    state.phase = 'joining';
    commit();
    let reply: Message | null = null;
    onSync = data => { if (!data.targetId || data.targetId === user.id) reply = data; };
    [game] = await Promise.all([loadGame(room.gameType), realtime.joinRoom(room.id, { id: user.id, name: user.name, isHost: false })]);
    const hostIsListed = () => realtime.presence.some(p => p.isHost && p.id !== user.id);
    const patience = line === null ? Infinity : 1 + line * 3;
    for (let attempt = 0; !reply && wanted === room.id && attempt < (hostIsListed() ? Math.max(12, patience) : patience); attempt++) {
      realtime.send({ type: 'REQUEST_TABLE_SYNC', requesterId: user.id });
      for (let waited = 0; !reply && wanted === room.id && waited < 1400; waited += 60) await new Promise(r => setTimeout(r, 60));
    }
    onSync = null;
    if (wanted !== room.id) return goAway();
    const data = reply as Message | null;
    if (data?.room) return sitDown(data, false);
    Object.assign(state, { room: { ...room, hostId: user.id, hostName: user.name }, isHost: true, phase: 'joined' });
    game.reset();
    game.initHost();
    realtime.setHost(true, state.room!);
    commit();
  });
}

async function goAway() {
  sayGoodbye();
  resetRoom();
  commit();
  await realtime.leaveRoom();
}

export const tableTour = () => game?.tour ?? null;

/** The table has no chair for me. */
function turnAway() {
  resetRoom();
  state.phase = 'full';
  commit();
  return realtime.leaveRoom();
}

let onSync: ((data: Message) => void) | null = null;
let wanted: string | null = null; // the room being entered; leaving clears it and stops the search

/* ----------------------------------------------------------------- roll call */

// Broadcasts are not redelivered. "I am here" is therefore repeated until the host confirms it,
// and the host asks who is present after it was away or when it sees someone it does not know.
let checkInTimer: ReturnType<typeof setTimeout> | null = null;
let unanswered = 0;

function stopCheckIn() {
  if (checkInTimer) clearTimeout(checkInTimer);
  checkInTimer = null;
  unanswered = 0;
}

function checkIn() {
  stopCheckIn();
  const tick = () => {
    if (!state.room || !state.user || state.isHost) return stopCheckIn();
    const me = game?.players().find(p => p.id === state.user!.id) ?? null;
    realtime.send({ type: 'CHECK_IN', playerId: state.user.id, player: me, isTv: state.room.tvId === state.user.id });
    unanswered++;
    updateTrouble();
    checkInTimer = setTimeout(tick, unanswered < 5 ? 1500 : 4000);
  };
  tick();
}

let rollCalledAt = 0;
function callTheRoll() {
  if (Date.now() - rollCalledAt < 1000) return;
  rollCalledAt = Date.now();
  realtime.send({ type: 'WHO_IS_HERE' });
}

/** After a dropped connection or a sleeping screen: catch up on whatever was missed. */
function refreshRoom() {
  if (state.phase !== 'joined') return;
  if (state.isHost) return callTheRoll();
  checkIn();
  game?.reconnected?.();
}

function updateTrouble() {
  if (state.phase !== 'joined') return;
  const trouble = realtime.isRoomOffline ? 'offline' : unanswered > 3 || (!state.isHost && Date.now() - heardAt > 9000) ? 'silent' : null;
  if (trouble === state.trouble) return;
  state.trouble = trouble;
  commit();
}

/* ------------------------------------------------------------ when the host is gone */

/** The host is heard at least every four seconds. After this long someone else takes the room. */
const PATIENCE = 16000;
let heardAt = Date.now();
let watchedAt = Date.now();
let taking = false;
const hostHeard = () => { heardAt = Date.now(); };

function watchHost() {
  const now = Date.now();
  // This device slept, or was off the network itself: that says nothing about the host
  if (now - watchedAt > 6000 || realtime.isRoomOffline) heardAt = now;
  watchedAt = now;
  if (state.phase !== 'joined' || !state.room || !state.user || state.isHost) return;
  updateTrouble();
  const heirs = (game?.players() ?? []).filter(p => !p.isBot && !p.away && p.id !== state.room!.hostId).map(p => p.id);
  if (state.room.tvId && state.room.tvId !== state.room.hostId) heirs.push(state.room.tvId);
  const rank = heirs.indexOf(state.user.id);
  // One after another, so the next in line steps in when the first one sleeps too
  if (rank >= 0 && now - heardAt > PATIENCE + rank * 6000) void takeOver();
}

async function takeOver() {
  if (taking) return;
  taking = true;
  const silentSince = heardAt;
  const heard = await realtime.reaches().finally(() => { taking = false; });
  const { room, user } = state;
  if (!heard || heardAt !== silentSince || !room || !user || state.isHost) return;
  const gone = room.hostName;
  room.term = (room.term ?? 0) + 1;
  realtime.send({ type: 'TRANSFER_HOST', term: room.term, newHostId: user.id, newHostName: user.name });
  applyHost(user.id);
  publishRoom();
  if (!room.tour) toast(`${gone} mất kết nối nên bạn làm chủ phòng`);
}

/** Two devices may both think they are the host. The later term wins; returns false for the outdated one. */
function heed(data: Message) {
  const room = state.room!;
  const term = room.term ?? 0;
  if (data.type === 'TRANSFER_HOST') return data.term > term || (data.term === term && data.newHostId < room.hostId);
  if (data.senderId === room.hostId) {
    if (data.term > term) room.term = data.term;
    return data.term >= term;
  }
  if (data.term > term || (data.term === term && data.senderId < room.hostId)) {
    room.term = data.term;
    applyHost(data.senderId);
    return true;
  }
  if (state.isHost) callTheRoll(); // lets the outdated host know
  return false;
}

/** Hand the room to someone else, or close it when nobody is left. */
function sayGoodbye(mayReturn = false) {
  const { room, user, isHost } = state;
  if (!room || !user) return;
  if (isHost) {
    const next = game?.players().find(p => !p.isBot && !p.away && p.id !== user.id);
    if (!room.tour) realtime.unpublishRoom(room.id);
    if (!next) return realtime.send({ type: 'ROOM_CLOSED_BY_HOST' });
    realtime.send({ type: 'TRANSFER_HOST', term: (room.term ?? 0) + 1, newHostId: next.id, newHostName: next.name });
    state.isHost = false;
  }
  realtime.send({ type: 'PLAYER_LEFT_ROOM', playerId: user.id, playerName: user.name, mayReturn });
}

export function leaveRoom() {
  wanted = null;
  return enqueue(async () => {
    if (state.phase !== 'idle') await goAway();
  });
}

export function saveRoomConfig(config: RoomConfig) {
  if (!state.room || !state.isHost) return;
  Object.assign(state.room, config);
  realtime.send({ type: 'ROOM_CONFIG_UPDATED', config });
  publishRoom();
  toast('Đã lưu cài đặt phòng');
}

/* ------------------------------------------------------------- shared actions */

export function sendChat(text: string) {
  if (!text.trim() || !state.user) return;
  addChat(state.user.name, text.trim(), false);
  if (state.tour) tourHooks.chat(text.trim());
  else realtime.send({ type: 'CHAT_MSG', senderName: state.user.name, text: text.trim() });
  commit();
}

export function setScore(playerId: string, newScore: number) {
  const player = game?.players().find(p => p.id === playerId);
  if (!state.isHost || !player) return;
  player.roomScore = newScore;
  sound.playCoin();
  realtime.send({ type: 'HOST_ADJUSTED_SCORE', playerId, newScore });
  commit();
}

export function transferHost(player: Player) {
  if (!state.isHost || !state.room || player.isBot) return;
  realtime.unpublishRoom(state.room.id);
  state.room.term = (state.room.term ?? 0) + 1;
  realtime.send({ type: 'TRANSFER_HOST', term: state.room.term, newHostId: player.id, newHostName: player.name });
  applyHost(player.id);
  toast(`${player.name} là chủ phòng mới`);
}

function applyHost(id: string) {
  if (!state.room) return;
  const wasHost = state.isHost;
  state.room.hostId = id;
  state.isHost = state.user?.id === id;
  state.room.hostName = game?.players().find(p => p.id === id)?.name ?? (state.isHost ? state.user!.name : state.room.hostName);
  if (wasHost && !state.isHost && !state.room.tour) realtime.stopHosting();
  hostHeard();
  game?.players().forEach(p => { p.isHost = p.id === id; });
  game?.hostChanged(id);
  realtime.setHost(state.isHost, state.room);
  if (state.isHost) {
    stopCheckIn();
    callTheRoll();
  } else {
    checkIn();
  }
}

export function kickPlayer(player: Player) {
  if (!state.isHost) return;
  realtime.send({ type: 'PLAYER_KICKED', targetUserId: player.id });
  game?.playerLeft(player.id);
  publishRoom();
  commit();
}

export const roomPlayers = () => game?.players() ?? [];
export const nextMatch = () => game?.next();

function receive(data: Message) {
  if (data.type === 'TABLE_SYNC_REPLY' && onSync) return onSync(data);
  if (!state.room) return;
  if (data.term !== undefined && !heed(data)) return;
  if (data.senderId === state.room.hostId) {
    hostHeard();
    updateTrouble();
  }
  const handler = shared[data.type] ?? game?.handlers[data.type];
  if (!handler) return;
  handler(data);
  commit();
}

const shared: Record<string, (data: Message) => void> = {
  WHO_IS_HERE() {
    if (!state.isHost) checkIn();
  },
  CHECK_IN(data) {
    if (!state.isHost) return;
    if (data.isTv) {
      state.room!.tvId = data.playerId;
      game?.tvArrived?.(data.playerId);
    } else if (data.player && game?.admit(data.player) === false) {
      return realtime.send({ type: 'ROOM_FULL', targetId: data.playerId });
    }
    realtime.send({ type: 'CHECKED_IN', targetId: data.playerId, room: state.room });
  },
  CHECKED_IN(data) {
    if (state.isHost || data.targetId !== state.user?.id) return;
    stopCheckIn();
    Object.assign(state.room!, data.room);
    updateTrouble();
  },
  REQUEST_TABLE_SYNC(data) {
    if (!state.isHost) return;
    realtime.send({
      type: 'TABLE_SYNC_REPLY',
      targetId: data.requesterId,
      room: state.room,
      gameStatus: state.status,
      ...game?.syncPayload()
    });
  },
  ROOM_FULL(data) {
    if (data.targetId === state.user?.id) void turnAway();
  },
  ROOM_CLOSED_BY_HOST() {
    if (state.isHost) return;
    const isTable = !!state.room!.tour;
    resetRoom();
    void realtime.leaveRoom();
    if (!isTable) toast('Chủ phòng đã đóng bàn');
  },
  ROOM_CONFIG_UPDATED(data) {
    Object.assign(state.room!, data.config);
    toast('Chủ phòng vừa đổi cài đặt bàn');
  },
  HOST_ADJUSTED_SCORE(data) {
    const player = game?.players().find(p => p.id === data.playerId);
    if (player) player.roomScore = data.newScore;
    sound.playCoin();
  },
  TRANSFER_HOST(data) {
    state.room!.term = data.term;
    applyHost(data.newHostId);
    publishRoom();
    if (!state.room!.tour) toast(state.isHost ? 'Bạn là chủ phòng mới' : `${data.newHostName} là chủ phòng mới`);
  },
  PLAYER_LEFT_ROOM(data) {
    game?.playerLeft(data.playerId, data.mayReturn);
    publishRoom();
    if (data.playerName && !state.room?.tour) addChat('Phòng', `${data.playerName} ${data.mayReturn ? 'vừa mất kết nối' : 'đã rời phòng'}.`);
  },
  PLAYER_KICKED(data) {
    if (data.targetUserId === state.user?.id) {
      resetRoom();
      void realtime.leaveRoom();
      toast('Chủ phòng đã mời bạn ra khỏi bàn');
      return;
    }
    game?.playerLeft(data.targetUserId);
  },
  LOCAL_PRESENCE_UPDATE(data) {
    applyProfile(data.player);
  },
  CHAT_MSG(data) {
    addChat(data.senderName, data.text, false);
  }
};

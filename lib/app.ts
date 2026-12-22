'use client';

import { sound } from './engine/audio.js';
import { realtime } from './realtime';
import { addChat, commit, state, toast } from './store';
import type { GameModule, GameType, Message, Player, Room, RoomConfig, User } from './types';

const SESSION_KEY = 'chat_heo_auth_session_v2';

let game: GameModule | null = null;

const loadGame = async (type: GameType): Promise<GameModule> =>
  type === 'loto' ? (await import('./games/loto')).loto : (await import('./games/tienlen')).tienlen;

const typeOfCode = (code: string): GameType => (code.startsWith('LOTO') ? 'loto' : 'tienlen');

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

let started = false;

export function start() {
  if (started) return;
  started = true;
  realtime.onRooms = rooms => { state.rooms = rooms; commit(); };
  realtime.onMessage = receive;
  realtime.onReconnect = () => game?.reconnected?.();
  for (const store of ['sessionStorage', 'localStorage'] as const) {
    try {
      const user = JSON.parse(window[store].getItem(SESSION_KEY) || 'null');
      if (user?.id && user.name) { saveUser(user); break; }
    } catch {}
  }
  state.ready = true;
  commit();
  if (state.user) void realtime.connectLobby(state.user);

  // pagehide rather than beforeunload: iOS Safari never fires the latter
  window.addEventListener('pagehide', sayGoodbye);
  // Restored from the back/forward cache after we announced leaving: enter again cleanly
  window.addEventListener('pageshow', e => { if (e.persisted) window.location.reload(); });
}

export function login(username: string) {
  const name = cleanName(username);
  const id = `u_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
  saveUser({ id, username: name, name, provider: 'guest', isAuthenticated: true });
  commit();
  void realtime.connectLobby(state.user!);
}

/** Changes my name. Points in the room are untouched. */
export function updateProfile(username: string) {
  const name = cleanName(username);
  saveUser({ ...state.user!, username: name, name });
  applyProfile(state.user!);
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

export const inviteUrl = () => `${window.location.origin}/room/${state.room?.id ?? ''}`;

export function publishRoom() {
  const { room, user } = state;
  if (!state.isHost || !room || !user) return;
  if (room.isPrivate) return realtime.unpublishRoom(room.id);
  realtime.publishRoom({
    id: room.id,
    name: room.name,
    gameType: room.gameType,
    hostId: user.id,
    hostName: user.name,
    bet: room.bet,
    maxPlayers: room.maxPlayers,
    playerCount: Math.max(1, game?.players().length ?? 1),
    isPrivate: false,
    status: state.status
  });
}

function resetRoom() {
  game?.reset();
  game = null;
  Object.assign(state, {
    room: null, isHost: false, status: 'waiting', phase: 'idle', chat: [], unread: 0, results: null, dialog: null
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
  return enqueue(async () => {
    const user = state.user!;
    resetRoom();
    const id = `${gameType === 'loto' ? 'LOTO' : 'HEO'}-${Math.floor(1000 + Math.random() * 9000)}`;
    const room: Room = {
      ...config,
      id,
      gameType,
      hostId: user.id,
      hostName: user.name,
        tvId: asTv ? user.id : null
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

export function joinRoom(rawCode: string, tv = false) {
  const code = rawCode.trim().toUpperCase();
  return enqueue(async () => {
    const user = state.user;
    if (!user || state.room?.id === code) return;
    resetRoom();
    state.phase = 'joining';
    commit();

    let reply: Message | null = null;
    onSync = data => { if (!data.targetId || data.targetId === user.id) reply = data; };
    [game] = await Promise.all([
      loadGame(typeOfCode(code)),
      realtime.joinRoom(code, { id: user.id, name: user.name, isHost: false })
    ]);
    // Ask the host up to 4 times: on mobile networks one request or its reply can get lost
    for (let attempt = 0; attempt < 4 && !reply; attempt++) {
      realtime.send({ type: 'REQUEST_TABLE_SYNC', requesterId: user.id });
      for (let waited = 0; !reply && waited < 1400; waited += 60) await new Promise(r => setTimeout(r, 60));
      if (realtime.isRoomOffline) break; // no server: asking again cannot help
    }
    onSync = null;

    const hostRoom = realtime.presence.find(p => p.isHost && p.room)?.room;
    const data = (reply ?? (hostRoom ? { type: 'TABLE_SYNC_REPLY', room: hostRoom } : null)) as Message | null;
    if (!data?.room) {
      const offline = realtime.isRoomOffline;
      await realtime.leaveRoom();
      realtime.forgetRoom(code);
      resetRoom();
      state.phase = offline ? 'offline' : 'notfound';
      commit();
      return;
    }

    game = await loadGame(data.room.gameType);
    game.reset();
    Object.assign(state, {
      room: data.room,
      isHost: data.room.hostId === user.id,
      status: data.gameStatus || 'waiting',
      phase: 'joined'
    });
    game.enterSynced(data, { tv });
    commit();
  });
}

let onSync: ((data: Message) => void) | null = null;

/** Hand the room to someone else, or close it when nobody is left. */
function sayGoodbye() {
  const { room, user, isHost } = state;
  if (!room || !user) return;
  if (isHost) {
    const next = game?.players().find(p => !p.isBot && p.id !== user.id);
    realtime.unpublishRoom(room.id);
    if (!next) return realtime.send({ type: 'ROOM_CLOSED_BY_HOST' });
    realtime.send({ type: 'TRANSFER_HOST', newHostId: next.id, newHostName: next.name });
  }
  realtime.send({ type: 'PLAYER_LEFT_ROOM', playerId: user.id, playerName: user.name });
}

export function leaveRoom() {
  return enqueue(async () => {
    if (state.phase === 'idle') return;
    sayGoodbye();
    resetRoom();
    commit();
    await realtime.leaveRoom();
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
  realtime.send({ type: 'CHAT_MSG', senderName: state.user.name, text: text.trim() });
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
  realtime.send({ type: 'TRANSFER_HOST', newHostId: player.id, newHostName: player.name });
  applyHost(player.id);
  toast(`${player.name} là chủ phòng mới`);
}

function applyHost(id: string) {
  if (!state.room) return;
  state.room.hostId = id;
  state.isHost = state.user?.id === id;
  game?.players().forEach(p => { p.isHost = p.id === id; });
  game?.hostChanged(id);
}

export function kickPlayer(player: Player) {
  if (!state.isHost) return;
  realtime.send({ type: 'PLAYER_KICKED', targetUserId: player.id });
  game?.playerLeft(player.id);
  publishRoom();
  commit();
}

export const roomPlayers = () => game?.players() ?? [];

function receive(data: Message) {
  if (data.type === 'TABLE_SYNC_REPLY' && onSync) return onSync(data);
  if (!state.room) return;
  const handler = shared[data.type] ?? game?.handlers[data.type];
  if (!handler) return;
  handler(data);
  commit();
}

const shared: Record<string, (data: Message) => void> = {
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
  ROOM_CLOSED_BY_HOST() {
    if (state.isHost) return;
    resetRoom();
    void realtime.leaveRoom();
    toast('Chủ phòng đã đóng bàn');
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
    applyHost(data.newHostId);
    publishRoom();
    toast(state.isHost ? 'Bạn là chủ phòng mới' : `${data.newHostName} là chủ phòng mới`);
  },
  PLAYER_LEFT_ROOM(data) {
    game?.playerLeft(data.playerId);
    publishRoom();
    if (data.playerName) addChat('Phòng', `${data.playerName} đã rời phòng.`);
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

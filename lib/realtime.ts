import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import type { Message, Room, RoomSummary, User } from './types';

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const ROOMS_KEY = 'chat_heo_active_rooms_v2';
const ROOM_TTL = 2 * 60 * 60 * 1000;

type Handler = (data: Message) => void;
interface PresenceMeta { id: string; name: string; isHost: boolean; room?: Room }

/** `again`: the server forgot it, so send even what has not changed. */
type Announce = (key: string, meta: object, again?: boolean) => void;

/**
 * Supabase closes a channel for good after more than five presence updates in 30 seconds.
 * Sends the first few at once, then only the latest one as soon as there is room again.
 */
function presenceOf(channel: RealtimeChannel): Announce {
  const sent: number[] = [];
  let last = '';
  let next: [string, object] | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  const flush = () => {
    timer = null;
    if (!next || channel.state !== 'joined') return;
    const now = Date.now();
    while (sent.length && now - sent[0] > 31000) sent.shift();
    if (sent.length >= 4) {
      timer = setTimeout(flush, sent[0] + 31050 - now);
      return;
    }
    const [key, meta] = next;
    next = null;
    if (key === last) return;
    last = key;
    sent.push(now);
    channel.track(meta as Record<string, unknown>).catch(() => {});
  };
  return (key, meta, again) => {
    if (again) last = '';
    next = [key, meta];
    if (!timer) flush();
  };
}

/**
 * Lobby discovery and room messages. Two transports carry the same messages: Supabase between
 * devices, BroadcastChannel between tabs of one browser. `mid` drops the copy that arrives second.
 */
// One connection for the whole page: a tour and its table are two channels on it
let client: Promise<SupabaseClient | null> | null = null;
let supabase: SupabaseClient | null = null;

class Realtime {
  onMessage: Handler = () => {};
  onRooms: (rooms: RoomSummary[]) => void = () => {};
  onReconnect: () => void = () => {};
  /** Someone came or went, or the connection to the room changed. */
  onPresence: () => void = () => {};
  /** Added to every room message. */
  stamp: () => object = () => ({});

  /** The room channel is really subscribed, so other devices can reach it. */
  isRoomOnline = false;
  presence: PresenceMeta[] = [];

  private lobby: RealtimeChannel | null = null;
  private lobbyTabs: BroadcastChannel | null = null;
  private channel: RealtimeChannel | null = null;
  private tabs: BroadcastChannel | null = null;
  private roomId: string | null = null;
  private me: PresenceMeta | null = null;
  private user: User | null = null;
  private rooms = new Map<string, RoomSummary>();
  private hosted: RoomSummary | null = null;
  private seen = new Set<string>();

  get isConfigured() {
    return !!URL && !!KEY;
  }

  /** A server is configured but this device is not connected to it. */
  get isRoomOffline() {
    return this.isConfigured && !this.isRoomOnline;
  }

  /** The Supabase client is its own chunk, fetched after the first paint. */
  private connect() {
    client ??= (async () => {
      if (!URL || !KEY) return null;
      try {
        const { createClient } = await import('@supabase/supabase-js');
        supabase = createClient(URL, KEY, {
          auth: { persistSession: false, autoRefreshToken: false },
          // Browsers slow down timers of a covered or background window. Heartbeats from a worker keep it connected
          realtime: { worker: typeof Worker !== 'undefined' }
        });
      } catch (err) {
        console.warn('[realtime] Supabase client unavailable', err);
      }
      return supabase;
    })();
    return client;
  }

  /* ---------------------------------------------------------------- lobby */

  private announce: Announce | null = null;
  private present: Announce | null = null;
  /** Closed rooms: presence of a slow host may still mention them. */
  private gone = new Set<string>();

  private storedRooms(): Record<string, RoomSummary> {
    try {
      const map = JSON.parse(localStorage.getItem(ROOMS_KEY) || '{}');
      for (const id of Object.keys(map)) {
        if (!map[id] || Date.now() - (map[id].updatedAt || 0) > ROOM_TTL) delete map[id];
      }
      return map;
    } catch {
      return {};
    }
  }

  private storeRooms(change: (map: Record<string, RoomSummary>) => void) {
    try {
      const map = this.storedRooms();
      change(map);
      localStorage.setItem(ROOMS_KEY, JSON.stringify(map));
    } catch {}
  }

  private emitRooms() {
    this.onRooms([...this.rooms.values()].sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)));
  }

  async connectLobby(user: User) {
    this.user = user;
    Object.values(this.storedRooms()).forEach(r => this.rooms.set(r.id, r));
    this.emitRooms();
    if (!this.lobbyTabs && typeof BroadcastChannel !== 'undefined') {
      this.lobbyTabs = new BroadcastChannel('chat-heo-global-lobby-v2');
      this.lobbyTabs.onmessage = ev => this.onLobbyMessage(ev.data);
    }
    this.queryRooms();

    const supabase = await this.connect();
    if (!supabase || this.lobby) return;
    const lobby = (this.lobby = supabase.channel('lobby:global:v2', {
      config: { broadcast: { ack: false, self: false }, presence: { key: user.id } }
    }));
    this.announce = presenceOf(lobby);
    lobby
      .on('presence', { event: 'sync' }, () => {
        const online = new Set<string>();
        Object.values(lobby.presenceState<{ hostedRoom?: RoomSummary }>()).flat().forEach(({ hostedRoom }) => {
          if (!hostedRoom?.id) return;
          online.add(hostedRoom.id);
          // Broadcasts are newer than presence, which only changes with the room itself
          if (!this.rooms.has(hostedRoom.id) && !this.gone.has(hostedRoom.id)) this.rooms.set(hostedRoom.id, { ...hostedRoom, updatedAt: Date.now() });
        });
        this.rooms.forEach((room, id) => {
          if (room.source === 'presence' && !online.has(id)) this.rooms.delete(id);
        });
        this.emitRooms();
      })
      .on('broadcast', { event: 'lobby-event' }, ({ payload }) => this.onLobbyMessage(payload as Message))
      .subscribe(status => {
        if (status === 'CLOSED' && this.lobby === lobby) {
          this.lobby = null;
          setTimeout(() => { if (this.user) void this.connectLobby(this.user); }, 3000);
        }
        if (status !== 'SUBSCRIBED') return;
        this.trackLobby(true);
        this.queryRooms();
      });
  }

  queryRooms() {
    this.sendLobby({ type: 'LOBBY_QUERY_ROOMS' });
  }

  private trackLobby(again = false) {
    if (!this.lobby || !this.user) return;
    const { id, name } = this.user;
    this.announce?.(`${name} ${this.hosted?.id}`, { userId: id, name, hostedRoom: this.hosted }, again);
  }

  private sendLobby(payload: Message) {
    this.lobbyTabs?.postMessage(payload);
    // Before the subscription, supabase-js would fall back to an HTTP request per message
    if (this.lobby?.state === 'joined') {
      this.lobby.send({ type: 'broadcast', event: 'lobby-event', payload }).catch(() => {});
    }
  }

  private onLobbyMessage(data: Message) {
    if (data?.type === 'LOBBY_ROOM_UPSERT' && data.room?.id) {
      const room = { ...data.room, updatedAt: Date.now() } as RoomSummary;
      this.gone.delete(room.id);
      this.rooms.set(room.id, room);
      this.storeRooms(map => { map[room.id] = room; });
      this.emitRooms();
    } else if (data?.type === 'LOBBY_ROOM_REMOVED' && data.roomId) {
      this.forgetRoom(data.roomId);
    } else if (data?.type === 'LOBBY_QUERY_ROOMS' && this.hosted) {
      this.sendLobby({ type: 'LOBBY_ROOM_UPSERT', room: this.hosted });
    }
  }

  publishRoom(summary: RoomSummary) {
    const room = (this.hosted = { ...summary, source: 'presence', updatedAt: Date.now() });
    this.gone.delete(room.id);
    this.rooms.set(room.id, room);
    this.storeRooms(map => { map[room.id] = room; });
    this.trackLobby();
    this.sendLobby({ type: 'LOBBY_ROOM_UPSERT', room });
    this.emitRooms();
  }

  /** Someone else lists the room now. */
  stopHosting() {
    this.hosted = null;
    this.trackLobby();
  }

  unpublishRoom(roomId: string) {
    this.hosted = null;
    this.sendLobby({ type: 'LOBBY_ROOM_REMOVED', roomId });
    this.trackLobby();
    this.forgetRoom(roomId);
  }

  forgetRoom(roomId: string) {
    this.gone.add(roomId);
    this.rooms.delete(roomId);
    this.storeRooms(map => { delete map[roomId]; });
    this.emitRooms();
  }

  /* ----------------------------------------------------------------- room */

  async joinRoom(roomId: string, me: PresenceMeta) {
    this.roomId = roomId;
    this.me = me;
    this.isRoomOnline = false;
    this.presence = [];
    this.seen.clear();
    if (typeof BroadcastChannel !== 'undefined') {
      this.tabs = new BroadcastChannel(`chat-heo-room-${roomId}`);
      this.tabs.onmessage = ev => this.receive(ev.data);
    }

    await this.openRoom(roomId, me.id, false);
  }

  private async openRoom(roomId: string, myId: string, again: boolean) {
    const supabase = await this.connect();
    if (!supabase || this.roomId !== roomId) return;
    const channel = (this.channel = supabase.channel(`room:${roomId}`, {
      config: { broadcast: { ack: true, self: false }, presence: { key: myId } }
    }));
    this.present = presenceOf(channel);
    channel
      .on('presence', { event: 'sync' }, () => {
        this.presence = Object.values(channel.presenceState<PresenceMeta>()).map(entries => entries[0]).filter(Boolean);
        this.onPresence();
      })
      .on('broadcast', { event: 'game-event' }, ({ payload }) => this.receive(payload as Message));

    await new Promise<void>(resolve => {
      let settled = again;
      const settle = () => { settled = true; clearTimeout(timer); resolve(); };
      const timer = setTimeout(settle, 3200);
      channel.subscribe(status => {
        if (this.channel !== channel) return settle();
        this.isRoomOnline = status === 'SUBSCRIBED';
        // The server ended it; the library only retries after errors
        if (status === 'CLOSED') setTimeout(() => { if (this.channel === channel) void this.openRoom(roomId, myId, true); }, 2000);
        if (this.isRoomOnline) {
          this.trackMe(true);
          // Back after a dropped connection: messages sent meanwhile were lost
          if (settled) this.onReconnect();
        }
        settle();
        this.onPresence();
      });
    });
  }

  /** Newcomers look for the host in the presence list, so it has to follow the role. */
  setHost(isHost: boolean, room?: Room) {
    if (!this.me) return;
    this.me = { ...this.me, isHost, room: isHost ? room : undefined };
    this.trackMe();
  }

  private trackMe(again = false) {
    if (this.me) this.present?.(JSON.stringify(this.me), this.me, again);
  }

  updateMe(user: User) {
    this.user = user;
    this.trackLobby();
    if (!this.me) return;
    this.me = { ...this.me, name: user.name };
    this.trackMe();
    this.send({ type: 'LOCAL_PRESENCE_UPDATE', player: { id: user.id, name: user.name } });
  }

  send(message: Message) {
    if (!this.roomId || !this.me) return;
    const payload = {
      ...this.stamp(),
      ...message,
      roomId: this.roomId,
      senderId: this.me.id,
      mid: Math.random().toString(36).slice(2, 12)
    };
    this.tabs?.postMessage(payload);
    if (this.channel?.state === 'joined') {
      this.channel.send({ type: 'broadcast', event: 'game-event', payload }).catch(() => {});
    }
  }

  /** Does the server really hear this device? The socket can look open long after the network is gone. */
  async reaches() {
    if (!this.isConfigured) return true;
    if (this.channel?.state !== 'joined') return false;
    return (await this.channel.send({ type: 'broadcast', event: 'ping', payload: {} }).catch(() => 'error')) === 'ok';
  }

  private receive(payload: Message) {
    if (!payload?.type || payload.roomId !== this.roomId || payload.senderId === this.me?.id) return;
    if (this.seen.has(payload.mid)) return;
    this.seen.add(payload.mid);
    if (this.seen.size > 400) this.seen.delete(this.seen.values().next().value!);
    this.onMessage(payload);
  }

  async leaveRoom() {
    const { channel, tabs } = this;
    this.channel = null;
    this.tabs = null;
    this.roomId = null;
    this.me = null;
    this.isRoomOnline = false;
    if (!channel && !tabs) return;
    await new Promise(r => setTimeout(r, 60)); // let the goodbye messages out first
    tabs?.close();
    if (channel) await supabase?.removeChannel(channel).catch(() => {});
  }
}

export const realtime = new Realtime();
/** The channel of the tour itself, open while people sit at its tables. */
export const tourLink = new Realtime();

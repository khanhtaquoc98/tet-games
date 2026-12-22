/**
 * Realtime Networking, Authentication & Global Lobby Discovery Layer
 * Supports:
 * 1. Username-only identity, remembered on this device
 * 2. Global Multi-Room Lobby Presence & Broadcast Discovery (`lobby:global`)
 * 3. Per-Room Realtime Channel (`room:<ROOM_CODE>`) + BroadcastChannel multi-tab sync
 */

const SESSION_USER_KEY = 'chat_heo_auth_session_v2';
const LOCAL_ROOMS_KEY = 'chat_heo_active_rooms_v2';

export class RealtimeManager {
  constructor() {
    this.supabase = null;
    this.lobbyChannel = null;
    this.lobbyBc = null;
    this.channel = null;
    this.localBc = null;
    this.roomId = null;
    this.player = null;
    this.listeners = new Map();
    this.presenceList = [];
    this.lobbyRooms = new Map(); // roomId -> roomSummary
    this.hostedRoomSummary = null;
    this.isSupabaseConnected = false; // SDK loaded; says nothing about the server being reachable
    this.isRoomOnline = false; // the room channel is really subscribed, so other devices can reach it
  }

  async initSupabase(url, anonKey) {
    if (!url || !anonKey) {
      this.isSupabaseConnected = false;
      return false;
    }

    try {
      const { createClient } = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm');
      this.supabase = createClient(url, anonKey, {
        auth: {
          persistSession: true,
          autoRefreshToken: true
        }
      });
      this.isSupabaseConnected = true;
      return true;
    } catch (err) {
      console.warn('[Realtime] Supabase SDK unavailable, using Local Multi-Tab Auth & Broadcast:', err);
      this.isSupabaseConnected = false;
      return false;
    }
  }

  /* =========================================================================
     IDENTITY (username only, remembered on this device)
     ========================================================================= */

  cleanUsername(raw) {
    const name = (raw || '').trim().replace(/\s+/g, ' ').slice(0, 18);
    if (name.length < 2) {
      throw new Error('Username phải có ít nhất 2 ký tự!');
    }
    return name;
  }

  saveSessionUser(user) {
    if (!user) {
      sessionStorage.removeItem(SESSION_USER_KEY);
      localStorage.removeItem(SESSION_USER_KEY);
      return;
    }
    // Save in both sessionStorage (per-tab testing convenience) and localStorage (persistent login)
    sessionStorage.setItem(SESSION_USER_KEY, JSON.stringify(user));
    localStorage.setItem(SESSION_USER_KEY, JSON.stringify(user));
  }

  async restoreSession() {
    // 1. Check tab-specific session first (allows testing 2 different logged-in accounts in 2 tabs!)
    try {
      const tabRaw = sessionStorage.getItem(SESSION_USER_KEY);
      if (tabRaw) {
        const parsed = JSON.parse(tabRaw);
        if (parsed && parsed.id && parsed.isAuthenticated) return parsed;
      }
    } catch {}

    // 2. Check Supabase Auth active session
    if (this.supabase) {
      try {
        const { data } = await this.supabase.auth.getSession();
        const sbUser = data?.session?.user;
        if (sbUser) {
          const meta = sbUser.user_metadata || {};
          const userObj = {
            id: sbUser.id,
            username: meta.username || (sbUser.email ? sbUser.email.split('@')[0] : 'player'),
            name: meta.nickname || meta.name || (sbUser.email ? sbUser.email.split('@')[0] : 'Game Thủ'),
            avatar: meta.avatar || '😎',
            provider: 'supabase',
            isAuthenticated: true
          };
          this.saveSessionUser(userObj);
          return userObj;
        }
      } catch (e) {
        console.warn('[Auth] Supabase getSession warning:', e);
      }
    }

    // 3. Check persistent localStorage session
    try {
      const localRaw = localStorage.getItem(SESSION_USER_KEY);
      if (localRaw) {
        const parsed = JSON.parse(localRaw);
        if (parsed && parsed.id && parsed.isAuthenticated) {
          sessionStorage.setItem(SESSION_USER_KEY, JSON.stringify(parsed));
          return parsed;
        }
      }
    } catch {}

    return null;
  }

  loginWithUsername({ username, avatar }) {
    const name = this.cleanUsername(username);
    const user = {
      id: `u_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`,
      username: name,
      name,
      avatar: avatar || '😎',
      provider: 'guest',
      isAuthenticated: true
    };
    this.saveSessionUser(user);
    return user;
  }

  async updateAccountProfile(user, { name, avatar }) {
    const username = this.cleanUsername(name);
    const updated = { ...user, username, name: username, avatar: avatar || user.avatar };
    this.saveSessionUser(updated);

    // Players who signed in before the username-only login still have a Supabase session
    if (this.supabase && updated.provider === 'supabase') {
      try {
        await this.supabase.auth.updateUser({
          data: { username, nickname: username, avatar: updated.avatar }
        });
      } catch (e) {}
    }

    return updated;
  }

  async logoutAccount() {
    await this.leaveRoom();
    await this.unpublishHostedRoom();
    if (this.supabase) {
      try {
        await this.supabase.auth.signOut();
      } catch (e) {}
    }
    this.saveSessionUser(null);
  }

  /* =========================================================================
     GLOBAL MULTI-ROOM LOBBY DISCOVERY (`lobby:global`)
     ========================================================================= */

  getStoredLocalRooms() {
    try {
      const map = JSON.parse(localStorage.getItem(LOCAL_ROOMS_KEY) || '{}');
      const now = Date.now();
      let dirty = false;
      for (const id of Object.keys(map)) {
        // Expire stale local rooms older than 2 hours
        if (!map[id] || (now - (map[id].updatedAt || 0) > 2 * 60 * 60 * 1000)) {
          delete map[id];
          dirty = true;
        }
      }
      if (dirty) localStorage.setItem(LOCAL_ROOMS_KEY, JSON.stringify(map));
      return map;
    } catch {
      return {};
    }
  }

  saveStoredLocalRoom(roomSummary) {
    if (!roomSummary || !roomSummary.id) return;
    const map = this.getStoredLocalRooms();
    map[roomSummary.id] = { ...roomSummary, updatedAt: Date.now() };
    localStorage.setItem(LOCAL_ROOMS_KEY, JSON.stringify(map));
  }

  removeStoredLocalRoom(roomId) {
    if (!roomId) return;
    const map = this.getStoredLocalRooms();
    if (map[roomId]) {
      delete map[roomId];
      localStorage.setItem(LOCAL_ROOMS_KEY, JSON.stringify(map));
    }
  }

  async connectLobby(user) {
    // Seed from localStorage for instant same-browser room visibility
    const localRooms = this.getStoredLocalRooms();
    Object.values(localRooms).forEach(r => this.lobbyRooms.set(r.id, r));

    // 1. Local BroadcastChannel for multi-tab lobby discovery
    if (typeof BroadcastChannel !== 'undefined' && !this.lobbyBc) {
      try {
        this.lobbyBc = new BroadcastChannel('chat-heo-global-lobby-v2');
        this.lobbyBc.onmessage = (ev) => this.handleLobbyEvent(ev.data);
      } catch (e) {}
    }

    // 2. Supabase Global Lobby Channel (Presence + Broadcast)
    if (this.supabase && !this.lobbyChannel) {
      try {
        this.lobbyChannel = this.supabase.channel('lobby:global:v2', {
          config: {
            broadcast: { ack: false, self: false },
            presence: { key: user.id }
          }
        });

        this.lobbyChannel
          .on('presence', { event: 'sync' }, () => {
            const pState = this.lobbyChannel.presenceState();
            const activeHostRoomIds = new Set();
            for (const key in pState) {
              const entries = pState[key] || [];
              entries.forEach(entry => {
                if (entry?.hostedRoom?.id) {
                  activeHostRoomIds.add(entry.hostedRoom.id);
                  this.lobbyRooms.set(entry.hostedRoom.id, {
                    ...entry.hostedRoom,
                    updatedAt: Date.now()
                  });
                }
              });
            }
            // Prune Supabase-sourced rooms whose host left presence (unless hosted locally)
            for (const [rId, rObj] of this.lobbyRooms.entries()) {
              if (rObj.source === 'presence' && !activeHostRoomIds.has(rId)) {
                this.lobbyRooms.delete(rId);
              }
            }
            this.emitLobbyRooms();
          })
          .on('broadcast', { event: 'lobby-event' }, ({ payload }) => {
            this.handleLobbyEvent(payload);
          });

        this.lobbyChannel.subscribe(async (status) => {
          if (status === 'SUBSCRIBED') {
            try {
              await this.lobbyChannel.track({
                userId: user.id,
                name: user.name,
                avatar: user.avatar,
                hostedRoom: this.hostedRoomSummary
              });
            } catch (e) {}
            this.broadcastLobby({ type: 'LOBBY_QUERY_ROOMS', requesterId: user.id });
          }
        });
      } catch (err) {
        console.warn('[Lobby] Supabase lobby channel error:', err);
      }
    }

    this.broadcastLobby({ type: 'LOBBY_QUERY_ROOMS', requesterId: user.id });
    this.emitLobbyRooms();
  }

  broadcastLobby(payload) {
    const msg = { ...payload, timestamp: Date.now() };
    if (this.lobbyBc) {
      try { this.lobbyBc.postMessage(msg); } catch {}
    }
    if (this.lobbyChannel && this.isSupabaseConnected) {
      this.lobbyChannel.send({
        type: 'broadcast',
        event: 'lobby-event',
        payload: msg
      }).catch(() => {});
    }
  }

  handleLobbyEvent(data) {
    if (!data || !data.type) return;

    if (data.type === 'LOBBY_ROOM_UPSERT' && data.room?.id) {
      this.lobbyRooms.set(data.room.id, { ...data.room, updatedAt: Date.now() });
      this.saveStoredLocalRoom(data.room);
      this.emitLobbyRooms();
    } else if (data.type === 'LOBBY_ROOM_REMOVED' && data.roomId) {
      this.lobbyRooms.delete(data.roomId);
      this.removeStoredLocalRoom(data.roomId);
      this.emitLobbyRooms();
    } else if (data.type === 'LOBBY_QUERY_ROOMS') {
      if (this.hostedRoomSummary) {
        this.broadcastLobby({
          type: 'LOBBY_ROOM_UPSERT',
          room: this.hostedRoomSummary
        });
      }
    }
  }

  async publishHostedRoom(roomSummary) {
    if (!roomSummary || !roomSummary.id) return;
    this.hostedRoomSummary = {
      ...roomSummary,
      source: 'presence',
      updatedAt: Date.now()
    };
    this.lobbyRooms.set(roomSummary.id, this.hostedRoomSummary);
    this.saveStoredLocalRoom(this.hostedRoomSummary);

    if (this.lobbyChannel && this.isSupabaseConnected) {
      try {
        await this.lobbyChannel.track({
          userId: roomSummary.hostId,
          name: roomSummary.hostName,
          avatar: roomSummary.hostAvatar,
          hostedRoom: this.hostedRoomSummary
        });
      } catch {}
    }

    this.broadcastLobby({
      type: 'LOBBY_ROOM_UPSERT',
      room: this.hostedRoomSummary
    });
    this.emitLobbyRooms();
  }

  async unpublishHostedRoom(roomId = null) {
    const targetId = roomId || this.hostedRoomSummary?.id;
    this.hostedRoomSummary = null;
    if (targetId) {
      this.lobbyRooms.delete(targetId);
      this.removeStoredLocalRoom(targetId);
      this.broadcastLobby({
        type: 'LOBBY_ROOM_REMOVED',
        roomId: targetId
      });
    }
    if (this.lobbyChannel && this.isSupabaseConnected && this.player) {
      try {
        await this.lobbyChannel.track({
          userId: this.player.id,
          name: this.player.name,
          avatar: this.player.avatar,
          hostedRoom: null
        });
      } catch {}
    }
    this.emitLobbyRooms();
  }

  getActiveRooms() {
    const localRooms = this.getStoredLocalRooms();
    Object.values(localRooms).forEach(r => {
      if (!this.lobbyRooms.has(r.id)) {
        this.lobbyRooms.set(r.id, r);
      }
    });
    return Array.from(this.lobbyRooms.values()).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  }

  emitLobbyRooms() {
    this.emit('lobby-rooms-updated', this.getActiveRooms());
  }

  /* =========================================================================
     PER-ROOM REALTIME CHANNEL (`room:<ROOM_ID>`)
     ========================================================================= */

  async joinRoom(roomId, playerMeta) {
    const cleanRoomId = (roomId || '').trim().toUpperCase();
    this.roomId = cleanRoomId;
    this.player = playerMeta;
    this.isRoomOnline = false;

    // 1. Local BroadcastChannel for instant multi-tab sync per roomId
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        if (this.localBc) this.localBc.close();
        this.localBc = new BroadcastChannel(`chat-heo-room-${cleanRoomId}`);
        this.localBc.onmessage = (event) => {
          this.handleIncomingEvent(event.data);
        };
      } catch (e) {
        console.warn('BroadcastChannel error:', e);
      }
    }

    // 2. Supabase Realtime Channel scoped to room:<cleanRoomId>
    if (this.supabase) {
      try {
        if (this.channel) {
          await this.supabase.removeChannel(this.channel);
        }

        this.channel = this.supabase.channel(`room:${cleanRoomId}`, {
          config: {
            broadcast: { ack: true, self: false },
            presence: { key: playerMeta.id }
          }
        });

        this.channel
          .on('presence', { event: 'sync' }, () => {
            const pState = this.channel.presenceState();
            const list = [];
            for (const key in pState) {
              if (pState[key] && pState[key][0]) {
                list.push(pState[key][0]);
              }
            }
            this.presenceList = list;
            this.emit('presence-update', list);
          })
          .on('presence', { event: 'join' }, ({ newPresences }) => {
            this.emit('player-joined', newPresences);
          })
          .on('presence', { event: 'leave' }, ({ leftPresences }) => {
            this.emit('player-left', leftPresences);
          })
          .on('broadcast', { event: 'game-event' }, ({ payload }) => {
            this.handleIncomingEvent(payload);
          });

        let settled = false;
        await new Promise((resolve) => {
          const timeoutId = setTimeout(() => { settled = true; resolve(); }, 3200);
          this.channel.subscribe(async (status) => {
            this.isRoomOnline = status === 'SUBSCRIBED';
            if (status === 'SUBSCRIBED') {
              clearTimeout(timeoutId);
              const isReconnect = settled;
              settled = true;
              try {
                await this.channel.track(playerMeta);
              } catch {}
              // Back after a dropped connection: messages sent meanwhile were lost
              if (isReconnect) this.emit('room-reconnected', { roomId: cleanRoomId });
              resolve();
            } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
              clearTimeout(timeoutId);
              resolve();
            }
          });
        });
      } catch (err) {
        console.error('[Realtime] Supabase room channel error:', err);
      }
    }

    this.broadcast({
      type: 'LOCAL_JOIN',
      roomId: cleanRoomId,
      player: playerMeta
    });
  }

  async updatePresence(newMeta) {
    this.player = { ...this.player, ...newMeta };
    if (this.channel && this.isSupabaseConnected) {
      try {
        await this.channel.track(this.player);
      } catch {}
    }
    this.broadcast({
      type: 'LOCAL_PRESENCE_UPDATE',
      player: this.player
    });
  }

  broadcast(eventData) {
    if (!this.roomId) return;
    const payload = {
      ...eventData,
      roomId: this.roomId,
      senderId: this.player?.id,
      timestamp: Date.now()
    };

    if (this.localBc) {
      try {
        this.localBc.postMessage(payload);
      } catch {}
    }

    if (this.channel && this.isSupabaseConnected) {
      this.channel.send({
        type: 'broadcast',
        event: 'game-event',
        payload
      }).catch(() => {});
    }
  }

  handleIncomingEvent(payload) {
    if (!payload || !payload.type) return;
    if (payload.roomId && this.roomId && payload.roomId !== this.roomId) return;
    if (payload.senderId === this.player?.id && payload.type !== 'ECHO') return;
    this.emit(payload.type, payload);
  }

  on(event, callback) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, []);
    }
    this.listeners.get(event).push(callback);
  }

  emit(event, data) {
    if (this.listeners.has(event)) {
      this.listeners.get(event).forEach(cb => {
        try { cb(data); } catch (e) { console.error(`Error in listener for ${event}:`, e); }
      });
    }
  }

  async leaveRoom() {
    const playerId = this.player?.id;
    if (this.roomId) {
      this.broadcast({ type: 'LOCAL_LEAVE', playerId });
      await new Promise(r => setTimeout(r, 50));
    }

    if (this.channel && this.supabase) {
      try {
        await this.channel.untrack();
        await this.supabase.removeChannel(this.channel);
      } catch {}
      this.channel = null;
    }
    if (this.localBc) {
      try { this.localBc.close(); } catch {}
      this.localBc = null;
    }
    this.roomId = null;
    this.presenceList = [];
  }
}

export const realtime = new RealtimeManager();

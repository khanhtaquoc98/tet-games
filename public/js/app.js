/**
 * Chặt Heo & Lô Tô Tân Tân - Realtime Multiplayer Controller
 * Features:
 * 1. Username-only entry, remembered on the device (preserves ?room=CODE deep-link / QR invite)
 * 2. Multi-Room Creation, Discovery & Invite Friends (Direct URL + Room Code + Web Share)
 * 3. Full Tiến Lên Miền Nam (Chặt Heo) Realtime Engine + Bot AI
 * 4. Full Lô Tô Tân Tân Realtime Engine using authentic /assets/loto/*.jpg sheets + Bot AI
 */

import {
  Card,
  createDeck,
  shuffleDeck,
  sortCards,
  identifyCombination,
  canBeat,
  checkInstantWin,
  calculateThuiPenalty,
  getChopAmount,
  findSuggestedPlay,
  botDecidePlay
} from './engine.js';
import {
  LOTO_SHEETS,
  LOTO_IMAGE_BLOCKS,
  getLotoChant,
  getSheetById,
  createLotoPool,
  checkSheetProgress,
  LotoTracker
} from './lotoEngine.js?v=20261222_loto';
import { sound } from './audio.js?v=20261222_loto';
import { realtime } from './realtime.js?v=20261222_net';
import { CONFIG } from './config.js';
import { renderCardHTML } from './cardsRenderer.js?v=20261217_2000';

// Incremental progress of every sheet; rebuilt from the drawn numbers alone
const lotoTracker = new LotoTracker();

// Application State
const state = {
  // Authenticated User (null until logged in)
  user: null,
  authSelectedAvatar: '😎',
  pendingInviteRoomCode: null,
  pendingLotoTv: false, // opened with &tv=1: enter the room as its TV screen

  // Lobby state
  lobbyFilter: 'all', // 'all' | 'tienlen' | 'loto'
  isEditingExistingRoom: false,

  // Active Room state
  room: null, // { id, name, gameType: 'tienlen'|'loto', hostId, hostName, hostAvatar, bet, maxPlayers, turnTime, mode, drawInterval, maxSheets, allowBots, isPrivate }
  isHost: false,

  // Tiến Lên Miền Nam table state
  seats: [null, null, null, null],
  mySeatIndex: 0,
  isSpectator: false,
  gameStatus: 'waiting', // 'waiting' | 'playing' | 'finished'
  turnIndex: 0,
  activeTrick: null,
  passedSeats: new Set(),
  hand: [],
  botHands: [[], [], [], []],
  selectedCards: new Set(),
  sortModeSuit: false,
  turnTimerInterval: null,
  timeLeft: 20,
  winners: [],
  isFirstTrickOfGame: true,
  myPendingLeaveSeat: false,
  pendingJoinSeatIndex: null,
  selectedEmptySeatIndex: null,
  pendingTransferSeatIndex: null,
  isReady: false,
  lastWinnerId: null,
  lastMatchResults: null,

  // Lô Tô Tân Tân game state
  loto: {
    players: [], // [{ id, name, avatar, isHost, isBot, roomScore, sheetIds: [], waitingNumbers: [] }]
    drawnNumbers: [], // ordered list of drawn numbers
    drawnSet: lotoTracker.drawn, // owned by lotoTracker: change it through setLotoDrawnNumbers / applyLotoBallDrawn
    pool: [], // host-only remaining shuffled numbers
    markedNumbers: new Set(), // current player's marked numbers
    autoMark: false,
    voiceEnabled: true,
    autoDrawTimer: null,
    startTimer: null, // host: first ball after the start fanfare
    botWinTimer: null, // host: pending bot Kinh claim
    matchId: null, // set by the host at start; tells a missed match apart from a missed ball
    syncRequestedAt: 0,
    isAutoPaused: false,
    tvMode: false // this device is the room's shared screen and holds no ticket (room.tvId is its id)
  }
};

// DOM Cache
const DOM = {
  // Screens
  authScreen: document.getElementById('authScreen'),
  lobbyScreen: document.getElementById('lobbyScreen'),
  gameScreen: document.getElementById('gameScreen'),
  lotoScreen: document.getElementById('lotoScreen'),

  // Header
  btnGoHome: document.getElementById('btnGoHome'),
  headerUserPill: document.getElementById('headerUserPill'),
  btnOpenProfile: document.getElementById('btnOpenProfile'),
  playerAvatarDisplay: document.getElementById('playerAvatarDisplay'),
  playerNameDisplay: document.getElementById('playerNameDisplay'),
  btnLogout: document.getElementById('btnLogout'),
  btnOpenRules: document.getElementById('btnOpenRules'),
  btnToggleAudio: document.getElementById('btnToggleAudio'),

  // Auth Gate
  authInviteNotice: document.getElementById('authInviteNotice'),
  authInviteRoomCode: document.getElementById('authInviteRoomCode'),
  authErrorBox: document.getElementById('authErrorBox'),
  loginForm: document.getElementById('loginForm'),
  loginUsername: document.getElementById('loginUsername'),
  authAvatarChoices: document.getElementById('authAvatarChoices'),

  // Multi-Room Lobby
  lobbyWelcomeName: document.getElementById('lobbyWelcomeName'),
  quickJoinCodeForm: document.getElementById('quickJoinCodeForm'),
  joinRoomCodeInput: document.getElementById('joinRoomCodeInput'),
  btnOpenNewRoomModal: document.getElementById('btnOpenNewRoomModal'),
  btnRefreshRooms: document.getElementById('btnRefreshRooms'),
  roomsListContainer: document.getElementById('roomsListContainer'),
  countRoomsAll: document.getElementById('countRoomsAll'),
  countRoomsTienlen: document.getElementById('countRoomsTienlen'),
  countRoomsLoto: document.getElementById('countRoomsLoto'),

  // Create / Config Room Modal
  createRoomModal: document.getElementById('createRoomModal'),
  createRoomModalTitle: document.getElementById('createRoomModalTitle'),
  createRoomForm: document.getElementById('createRoomForm'),
  createRoomGameTypeGroup: document.getElementById('createRoomGameTypeGroup'),
  optGameTienLen: document.getElementById('optGameTienLen'),
  optGameLoto: document.getElementById('optGameLoto'),
  newRoomName: document.getElementById('newRoomName'),
  newRoomBet: document.getElementById('newRoomBet'),
  newRoomMaxPlayers: document.getElementById('newRoomMaxPlayers'),
  tlmnSpecificFields: document.getElementById('tlmnSpecificFields'),
  newRoomTurnTime: document.getElementById('newRoomTurnTime'),
  newRoomGameMode: document.getElementById('newRoomGameMode'),
  lotoSpecificFields: document.getElementById('lotoSpecificFields'),
  newRoomDrawInterval: document.getElementById('newRoomDrawInterval'),
  newRoomMaxSheets: document.getElementById('newRoomMaxSheets'),
  newRoomAllowBots: document.getElementById('newRoomAllowBots'),
  newRoomPrivate: document.getElementById('newRoomPrivate'),
  btnSubmitCreateRoom: document.getElementById('btnSubmitCreateRoom'),
  btnCloseCreateRoom: document.getElementById('btnCloseCreateRoom'),

  // Invite Modal
  inviteModal: document.getElementById('inviteModal'),
  btnCloseInviteModal: document.getElementById('btnCloseInviteModal'),
  inviteModalRoomCode: document.getElementById('inviteModalRoomCode'),
  btnCopyRoomCodeOnly: document.getElementById('btnCopyRoomCodeOnly'),
  inviteModalUrlInput: document.getElementById('inviteModalUrlInput'),
  inviteQr: document.getElementById('inviteQr'),
  btnLotoTv: document.getElementById('btnLotoTv'),
  btnLotoFullscreen: document.getElementById('btnLotoFullscreen'),
  lotoTvQr: document.getElementById('lotoTvQr'),
  lotoTvRoomCode: document.getElementById('lotoTvRoomCode'),
  lotoTvAlert: document.getElementById('lotoTvAlert'),
  newRoomLotoTv: document.getElementById('newRoomLotoTv'),
  btnCopyInviteUrl: document.getElementById('btnCopyInviteUrl'),
  btnNativeShareInvite: document.getElementById('btnNativeShareInvite'),
  btnDoneInviteModal: document.getElementById('btnDoneInviteModal'),

  // Tiến Lên Table
  tlmnRoomInfoBox: document.getElementById('tlmnRoomInfoBox'),
  tableRoomName: document.getElementById('tableRoomName'),
  tableRoomCode: document.getElementById('tableRoomCode'),
  tableRoomBet: document.getElementById('tableRoomBet'),
  spectatorBadge: document.getElementById('spectatorBadge'),
  btnCopyInvite: document.getElementById('btnCopyInvite'),
  btnLeaveRoom: document.getElementById('btnLeaveRoom'),
  btnToggleChat: document.getElementById('btnToggleChat'),
  btnTableMenu: document.getElementById('btnTableMenu'),
  tableMenuDropdown: document.getElementById('tableMenuDropdown'),
  menuItemHostSettings: document.getElementById('menuItemHostSettings'),
  menuItemHostAdjustScores: document.getElementById('menuItemHostAdjustScores'),
  menuItemMatchHistory: document.getElementById('menuItemMatchHistory'),
  menuItemInGameRules: document.getElementById('menuItemInGameRules'),
  menuItemCopyInvite: document.getElementById('menuItemCopyInvite'),
  menuItemChat: document.getElementById('menuItemChat'),
  menuItemLeaveSeat: document.getElementById('menuItemLeaveSeat'),
  menuItemLeaveSeatText: document.getElementById('menuItemLeaveSeatText'),
  menuItemLeaveRoom: document.getElementById('menuItemLeaveRoom'),

  shuffleOverlay: document.getElementById('shuffleOverlay'),
  shuffleStatusText: document.getElementById('shuffleStatusText'),
  spectatorHUD: document.getElementById('spectatorHUD'),
  btnSpectatorTakeSeat: document.getElementById('btnSpectatorTakeSeat'),
  bottomEmptySeatBox: document.getElementById('bottomEmptySeatBox'),
  bottomReadyBadge: document.getElementById('bottomReadyBadge'),
  pendingLeaveBanner: document.getElementById('pendingLeaveBanner'),
  btnCancelPendingLeave: document.getElementById('btnCancelPendingLeave'),
  playerActionButtons: document.getElementById('playerActionButtons'),
  myHandContainer: document.getElementById('myHandContainer'),
  centerTrickLabel: document.getElementById('centerTrickLabel'),
  trickPile: document.getElementById('trickPile'),
  tableCenterWaitingActions: document.getElementById('tableCenterWaitingActions'),
  btnStartGame: document.getElementById('btnStartGame'),
  btnReadyToggle: document.getElementById('btnReadyToggle'),
  btnAddBotBtn: document.getElementById('btnAddBotBtn'),
  btnPlayCards: document.getElementById('btnPlayCards'),
  btnPassTurn: document.getElementById('btnPassTurn'),
  btnSortCards: document.getElementById('btnSortCards'),
  btnHintCards: document.getElementById('btnHintCards'),
  selectedCount: document.getElementById('selectedCount'),

  // Lô Tô Screen
  lotoRoomInfoBox: document.getElementById('lotoRoomInfoBox'),
  lotoRoomNameDisplay: document.getElementById('lotoRoomNameDisplay'),
  lotoRoomCodeDisplay: document.getElementById('lotoRoomCodeDisplay'),
  lotoRoomBetDisplay: document.getElementById('lotoRoomBetDisplay'),
  btnLotoInvite: document.getElementById('btnLotoInvite'),
  btnLotoChat: document.getElementById('btnLotoChat'),
  btnLotoAdjustScores: document.getElementById('btnLotoAdjustScores'),
  btnLotoLeaveRoom: document.getElementById('btnLotoLeaveRoom'),
  lotoStatusBadge: document.getElementById('lotoStatusBadge'),
  lotoVoiceCheckbox: document.getElementById('lotoVoiceCheckbox'),
  lotoCurrentBall: document.getElementById('lotoCurrentBall'),
  lotoChantText: document.getElementById('lotoChantText'),
  lotoDrawnCount: document.getElementById('lotoDrawnCount'),
  lotoRecentBalls: document.getElementById('lotoRecentBalls'),
  lotoHostControls: document.getElementById('lotoHostControls'),
  btnLotoStartGame: document.getElementById('btnLotoStartGame'),
  btnLotoDrawNext: document.getElementById('btnLotoDrawNext'),
  btnLotoToggleAuto: document.getElementById('btnLotoToggleAuto'),
  lotoPlayerCount: document.getElementById('lotoPlayerCount'),
  btnLotoAddBot: document.getElementById('btnLotoAddBot'),
  lotoPlayersList: document.getElementById('lotoPlayersList'),
  lotoWaitingPlayersBox: document.getElementById('lotoWaitingPlayersBox'),
  lotoWaitingPlayers: document.getElementById('lotoWaitingPlayers'),
  lotoAutoMarkCheckbox: document.getElementById('lotoAutoMarkCheckbox'),
  lotoMasterGrid: document.getElementById('lotoMasterGrid'),
  lotoPickerPanel: document.getElementById('lotoPickerPanel'),
  mySelectedSheetsBadge: document.getElementById('mySelectedSheetsBadge'),
  lotoSheetsGallery: document.getElementById('lotoSheetsGallery'),
  lotoActiveBoard: document.getElementById('lotoActiveBoard'),
  myActiveTicketTabs: document.getElementById('myActiveTicketTabs'),
  btnSwitchTicketModal: document.getElementById('btnSwitchTicketModal'),
  btnShoutKinh: document.getElementById('btnShoutKinh'),
  lotoWaitingAlert: document.getElementById('lotoWaitingAlert'),
  lotoWaitingNumbersList: document.getElementById('lotoWaitingNumbersList'),
  lotoTicketsDisplayWrap: document.getElementById('lotoTicketsDisplayWrap'),

  // Shared Modals & Drawers
  transferHostModal: document.getElementById('transferHostModal'),
  transferTargetAvatar: document.getElementById('transferTargetAvatar'),
  transferTargetName: document.getElementById('transferTargetName'),
  transferTargetSeatLabel: document.getElementById('transferTargetSeatLabel'),
  btnQuickAdjustThisPlayer: document.getElementById('btnQuickAdjustThisPlayer'),
  btnCancelTransferHost: document.getElementById('btnCancelTransferHost'),
  btnConfirmTransferHost: document.getElementById('btnConfirmTransferHost'),
  btnKickPlayer: document.getElementById('btnKickPlayer'),

  emptySeatModal: document.getElementById('emptySeatModal'),
  emptySeatModalTargetText: document.getElementById('emptySeatModalTargetText'),
  btnConfirmSwitchSeat: document.getElementById('btnConfirmSwitchSeat'),
  btnAddBotThisSeat: document.getElementById('btnAddBotThisSeat'),
  btnCancelEmptySeatModal: document.getElementById('btnCancelEmptySeatModal'),

  hostAdjustScoreModal: document.getElementById('hostAdjustScoreModal'),
  hostAdjustPlayerList: document.getElementById('hostAdjustPlayerList'),
  btnCloseAdjustScore: document.getElementById('btnCloseAdjustScore'),

  profileModal: document.getElementById('profileModal'),
  profileForm: document.getElementById('profileForm'),
  profileNameInput: document.getElementById('profileNameInput'),
  btnCloseProfile: document.getElementById('btnCloseProfile'),

  rulesModal: document.getElementById('rulesModal'),
  btnCloseRules: document.getElementById('btnCloseRules'),
  btnConfirmRules: document.getElementById('btnConfirmRules'),

  scoreboardModal: document.getElementById('scoreboardModal'),
  scoreboardTitle: document.getElementById('scoreboardTitle'),
  scoreboardSubtitle: document.getElementById('scoreboardSubtitle'),
  scoreboardColMetric: document.getElementById('scoreboardColMetric'),
  scoreboardRows: document.getElementById('scoreboardRows'),
  btnCloseScoreboard: document.getElementById('btnCloseScoreboard'),
  scoreboardPostGameActions: document.getElementById('scoreboardPostGameActions'),
  scoreboardHistoryActions: document.getElementById('scoreboardHistoryActions'),
  btnScoreboardClose: document.getElementById('btnScoreboardClose'),
  btnScoreboardLeave: document.getElementById('btnScoreboardLeave'),
  btnScoreboardRematch: document.getElementById('btnScoreboardRematch'),

  chatDrawer: document.getElementById('chatDrawer'),
  btnCloseChat: document.getElementById('btnCloseChat'),
  chatMessages: document.getElementById('chatMessages'),
  chatForm: document.getElementById('chatForm'),
  chatInput: document.getElementById('chatInput')
};

/* ============================================================================
   BOOT & NAVIGATION
   ============================================================================ */

async function initApp() {
  // Parse invite URL param (?room=CODE)
  const params = new URLSearchParams(window.location.search);
  const invitedRoom = (params.get('room') || '').trim().toUpperCase();
  if (invitedRoom) {
    state.pendingInviteRoomCode = invitedRoom;
    state.pendingLotoTv = params.get('tv') === '1';
    if (DOM.authInviteNotice && DOM.authInviteRoomCode) {
      DOM.authInviteRoomCode.textContent = invitedRoom;
      DOM.authInviteNotice.style.display = 'flex';
    }
  }

  setupAuthControls();
  setupLobbyControls();
  setupEventListeners();
  setupLotoControls();
  setupRealtimeListeners();

  // Connect Supabase client if configured
  if (CONFIG.SUPABASE_URL && CONFIG.SUPABASE_ANON_KEY) {
    await realtime.initSupabase(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_ANON_KEY);
  }

  // Check active authenticated session (Mandatory login to play!)
  const sessionUser = await realtime.restoreSession();
  if (sessionUser && sessionUser.isAuthenticated) {
    await onAuthenticated(sessionUser);
  } else {
    showScreen('authScreen');
  }
}

function showScreen(screenId) {
  ['authScreen', 'lobbyScreen', 'gameScreen', 'lotoScreen'].forEach(id => {
    const el = DOM[id];
    if (!el) return;
    if (id === screenId) el.classList.add('active');
    else el.classList.remove('active');
  });
}

function requireAuthenticated() {
  if (!state.user || !state.user.isAuthenticated) {
    showToast('👤 Vui lòng nhập username để tham gia chơi!');
    showScreen('authScreen');
    return false;
  }
  return true;
}

async function onAuthenticated(userObj) {
  state.user = userObj;
  updateUserDisplay();

  // Connect to global multi-room lobby discovery
  await realtime.connectLobby(state.user);
  renderLobbyRoomsList(realtime.getActiveRooms());

  // If user arrived via an invite link (?room=XXXX), join that room automatically!
  if (state.pendingInviteRoomCode) {
    const codeToJoin = state.pendingInviteRoomCode;
    state.pendingInviteRoomCode = null;
    if (DOM.authInviteNotice) DOM.authInviteNotice.style.display = 'none';
    await joinRoomByCodeOrSummary(codeToJoin);
  } else {
    showScreen('lobbyScreen');
  }
}

function updateUserDisplay() {
  if (!state.user || !state.user.isAuthenticated) {
    if (DOM.headerUserPill) DOM.headerUserPill.style.display = 'none';
    return;
  }

  if (DOM.headerUserPill) DOM.headerUserPill.style.display = 'inline-flex';
  if (DOM.playerAvatarDisplay) DOM.playerAvatarDisplay.textContent = state.user.avatar || '😎';
  if (DOM.playerNameDisplay) DOM.playerNameDisplay.textContent = state.user.name || 'Game Thủ';
  if (DOM.lobbyWelcomeName) DOM.lobbyWelcomeName.textContent = `${state.user.avatar || '😎'} ${state.user.name}`;
  if (DOM.profileNameInput) DOM.profileNameInput.value = state.user.name;
}

/** Show a player's new username/avatar in the current room. Their points are untouched. */
function applyPlayerProfile({ id, name, avatar }) {
  if (!state.room || !id || !name) return;
  if (state.room.hostId === id) {
    state.room.hostName = name;
    state.room.hostAvatar = avatar;
  }
  const isLoto = state.room.gameType === 'loto';
  const player = (isLoto ? state.loto.players : state.seats).find(p => p && p.id === id);
  if (player) {
    player.name = name;
    player.avatar = avatar;
  }
  if (isLoto) {
    renderLotoPlayersList();
    renderLotoPickerGallery();
  } else {
    renderTableSeats();
  }
  if (state.isHost) publishHostLobbySummary();
}

function formatScore(score) {
  if (score > 0) {
    return `<span style="color: #16a34a; font-weight: 800;">+${score.toLocaleString('vi-VN')} điểm</span>`;
  } else if (score < 0) {
    return `<span style="color: #dc2626; font-weight: 800;">${score.toLocaleString('vi-VN')} điểm</span>`;
  }
  return `<span style="color: #ca8a04; font-weight: 700;">0 điểm</span>`;
}

function showToast(message) {
  let toastEl = document.getElementById('globalToast');
  if (!toastEl) {
    toastEl = document.createElement('div');
    toastEl.id = 'globalToast';
    toastEl.className = 'app-toast';
    document.body.appendChild(toastEl);
  }
  toastEl.textContent = message;
  toastEl.classList.add('show');
  clearTimeout(toastEl._timer);
  toastEl._timer = setTimeout(() => {
    toastEl.classList.remove('show');
  }, 2900);
}

/* ============================================================================
   AUTHENTICATION GATE CONTROLS
   ============================================================================ */

function setupAuthControls() {
  // Avatar selection
  document.querySelectorAll('#authAvatarChoices .avatar-option').forEach(opt => {
    opt.onclick = () => {
      sound.playClick();
      state.authSelectedAvatar = opt.dataset.avatar || '😎';
      document.querySelectorAll('#authAvatarChoices .avatar-option').forEach(o => {
        o.classList.toggle('selected', o === opt);
      });
    };
  });

  const showAuthError = (msg) => {
    if (!DOM.authErrorBox) return;
    DOM.authErrorBox.textContent = `⚠️ ${msg}`;
    DOM.authErrorBox.style.display = 'block';
  };

  if (DOM.loginForm) {
    DOM.loginForm.onsubmit = async (e) => {
      e.preventDefault();
      sound.playClick();
      if (DOM.authErrorBox) DOM.authErrorBox.style.display = 'none';
      const btn = document.getElementById('btnLoginSubmit');
      if (btn) btn.disabled = true;
      try {
        const user = realtime.loginWithUsername({
          username: DOM.loginUsername.value,
          avatar: state.authSelectedAvatar
        });
        showToast(`🎉 Xin chào ${user.name}!`);
        await onAuthenticated(user);
      } catch (err) {
        showAuthError(err.message || 'Không vào được, vui lòng thử lại!');
      } finally {
        if (btn) btn.disabled = false;
      }
    };
  }

  if (DOM.btnLogout) {
    DOM.btnLogout.onclick = async () => {
      sound.playClick();
      if (state.room) {
        await leaveCurrentRoom(true);
      }
      await realtime.logoutAccount();
      state.user = null;
      updateUserDisplay();
      window.history.replaceState({}, '', window.location.pathname);
      showScreen('authScreen');
      showToast('👋 Bạn đã thoát. Nhập username để chơi tiếp.');
    };
  }
}

/* ============================================================================
   MULTI-ROOM LOBBY, ROOM CREATION & INVITE SYSTEM
   ============================================================================ */

function generateRoomCode(gameType) {
  const prefix = gameType === 'loto' ? 'LOTO' : 'HEO';
  const num = Math.floor(1000 + Math.random() * 9000);
  return `${prefix}-${num}`;
}

function getInviteUrl(roomId) {
  const code = roomId || state.room?.id || '';
  return `${window.location.origin}${window.location.pathname}?room=${encodeURIComponent(code)}`;
}

let qrLibrary = null; // loaded on first use

async function renderQr(el, url) {
  if (!el || (el.dataset.url === url && el.querySelector('svg'))) return;
  el.dataset.url = url;
  el.innerHTML = '';
  try {
    qrLibrary ??= (await import('https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/+esm')).default;
    const qr = qrLibrary(0, 'M');
    qr.addData(url);
    qr.make();
    if (el.dataset.url === url) el.innerHTML = qr.createSvgTag({ cellSize: 6, margin: 24, scalable: true });
  } catch (err) {
    console.warn('[Invite] QR unavailable:', err);
    el.textContent = 'Không tải được mã QR. Hãy dùng mã phòng bên dưới.';
  }
}

function openInviteModal() {
  if (!state.room) return;
  sound.playClick();
  const code = state.room.id;
  const url = getInviteUrl(code);
  if (DOM.inviteModalRoomCode) DOM.inviteModalRoomCode.textContent = code;
  if (DOM.inviteModalUrlInput) DOM.inviteModalUrlInput.value = url;
  renderQr(DOM.inviteQr, url);
  if (DOM.btnNativeShareInvite) {
    DOM.btnNativeShareInvite.style.display = (typeof navigator !== 'undefined' && navigator.share) ? 'inline-flex' : 'none';
  }
  DOM.inviteModal?.classList.add('open');
}

function copyToClipboard(text, successMsg) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(() => {
      showToast(successMsg);
    }).catch(() => fallbackCopy(text, successMsg));
  } else {
    fallbackCopy(text, successMsg);
  }
}

function fallbackCopy(text, successMsg) {
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
    showToast(successMsg);
  } catch {
    showToast(text);
  }
}

function syncCreateRoomFormGameType(gameType) {
  const isLoto = gameType === 'loto';
  DOM.optGameTienLen?.classList.toggle('active', !isLoto);
  DOM.optGameLoto?.classList.toggle('active', isLoto);

  const radio = DOM.createRoomForm?.querySelector(`input[name="gameType"][value="${gameType}"]`);
  if (radio) radio.checked = true;

  if (DOM.tlmnSpecificFields) DOM.tlmnSpecificFields.style.display = isLoto ? 'none' : 'block';
  if (DOM.lotoSpecificFields) DOM.lotoSpecificFields.style.display = isLoto ? 'block' : 'none';

  // Adjust max players options dynamically for Tiến Lên (2-4) vs Lô Tô (2-16)
  if (DOM.newRoomMaxPlayers) {
    if (isLoto) {
      DOM.newRoomMaxPlayers.innerHTML = `
        <option value="8" selected>8 Người (Vừa vui)</option>
        <option value="16">16 Người (Đông vui Hội Xuân)</option>
        <option value="4">4 Người</option>
        <option value="2">2 Người (Solo)</option>
      `;
    } else {
      DOM.newRoomMaxPlayers.innerHTML = `
        <option value="4" selected>4 Người (Chuẩn Tiến Lên)</option>
        <option value="3">3 Người</option>
        <option value="2">2 Người (Solo tay đôi)</option>
      `;
    }
  }

  if (!state.isEditingExistingRoom && DOM.newRoomName) {
    DOM.newRoomName.value = isLoto
      ? `Hội Lô Tô của ${state.user?.name || 'Bạn'}`
      : `Bàn Chặt Heo của ${state.user?.name || 'Bạn'}`;
  }
}

function openCreateRoomModal(defaultGameType = 'tienlen', editingExisting = false) {
  if (!requireAuthenticated()) return;
  sound.playClick();
  state.isEditingExistingRoom = editingExisting;

  if (editingExisting && state.room) {
    if (DOM.createRoomModalTitle) DOM.createRoomModalTitle.textContent = '⚙️ Cài Đặt Phòng Chơi';
    if (DOM.createRoomGameTypeGroup) DOM.createRoomGameTypeGroup.style.display = 'none';
    if (DOM.btnSubmitCreateRoom) DOM.btnSubmitCreateRoom.textContent = '💾 Lưu Cài Đặt Phòng';
    syncCreateRoomFormGameType(state.room.gameType || 'tienlen');
    if (DOM.newRoomName) DOM.newRoomName.value = state.room.name;
    if (DOM.newRoomBet) DOM.newRoomBet.value = String(state.room.bet || 1);
    if (DOM.newRoomMaxPlayers) DOM.newRoomMaxPlayers.value = String(state.room.maxPlayers || 4);
    if (DOM.newRoomTurnTime) DOM.newRoomTurnTime.value = String(state.room.turnTime ?? 20);
    if (DOM.newRoomGameMode) DOM.newRoomGameMode.value = state.room.mode || 'nhat_nhi_ba_bet';
    if (DOM.newRoomDrawInterval) DOM.newRoomDrawInterval.value = String(state.room.drawInterval ?? 4);
    if (DOM.newRoomMaxSheets) DOM.newRoomMaxSheets.value = String(state.room.maxSheets || 2);
    if (DOM.newRoomAllowBots) DOM.newRoomAllowBots.checked = state.room.allowBots !== false;
    if (DOM.newRoomPrivate) DOM.newRoomPrivate.checked = !!state.room.isPrivate;
  } else {
    if (DOM.createRoomModalTitle) DOM.createRoomModalTitle.textContent = '➕ Tạo Phòng Chơi Mới';
    if (DOM.createRoomGameTypeGroup) DOM.createRoomGameTypeGroup.style.display = 'block';
    if (DOM.btnSubmitCreateRoom) DOM.btnSubmitCreateRoom.textContent = '🚀 Tạo Phòng & Vào Bàn Ngay';
    syncCreateRoomFormGameType(defaultGameType);
  }

  DOM.createRoomModal?.classList.add('open');
}

function setupLobbyControls() {
  if (DOM.btnOpenNewRoomModal) {
    DOM.btnOpenNewRoomModal.onclick = () => openCreateRoomModal('tienlen', false);
  }

  document.querySelectorAll('[data-quick-create]').forEach(btn => {
    btn.onclick = () => openCreateRoomModal(btn.dataset.quickCreate, false);
  });

  if (DOM.optGameTienLen) {
    DOM.optGameTienLen.onclick = () => syncCreateRoomFormGameType('tienlen');
  }
  if (DOM.optGameLoto) {
    DOM.optGameLoto.onclick = () => syncCreateRoomFormGameType('loto');
  }

  // Filter tabs
  document.querySelectorAll('.filter-tab').forEach(tab => {
    tab.onclick = () => {
      sound.playClick();
      state.lobbyFilter = tab.dataset.filter || 'all';
      document.querySelectorAll('.filter-tab').forEach(t => t.classList.toggle('active', t === tab));
      renderLobbyRoomsList(realtime.getActiveRooms());
    };
  });

  if (DOM.btnRefreshRooms) {
    DOM.btnRefreshRooms.onclick = () => {
      sound.playClick();
      if (state.user) {
        realtime.broadcastLobby({ type: 'LOBBY_QUERY_ROOMS', requesterId: state.user.id });
      }
      renderLobbyRoomsList(realtime.getActiveRooms());
      showToast('🔄 Đã làm mới danh sách phòng đang mở!');
    };
  }

  // Quick Join by Room Code
  if (DOM.quickJoinCodeForm) {
    DOM.quickJoinCodeForm.onsubmit = async (e) => {
      e.preventDefault();
      if (!requireAuthenticated()) return;
      const code = (DOM.joinRoomCodeInput?.value || '').trim().toUpperCase();
      if (!code) {
        showToast('⚠️ Vui lòng nhập mã phòng (VD: HEO-1234 hoặc LOTO-6868)!');
        return;
      }
      sound.playClick();
      await joinRoomByCodeOrSummary(code);
    };
  }

  // Create / Save Room Form Submit
  if (DOM.createRoomForm) {
    DOM.createRoomForm.onsubmit = async (e) => {
      e.preventDefault();
      if (!requireAuthenticated()) return;
      sound.playClick();

      const selectedRadio = DOM.createRoomForm.querySelector('input[name="gameType"]:checked');
      const gameType = state.isEditingExistingRoom
        ? (state.room?.gameType || 'tienlen')
        : (selectedRadio?.value || 'tienlen');

      const name = (DOM.newRoomName?.value || '').trim() || 'Phòng Giao Lưu';
      const bet = parseInt(DOM.newRoomBet?.value || '1', 10);
      const maxPlayers = parseInt(DOM.newRoomMaxPlayers?.value || '4', 10);
      const turnTime = parseInt(DOM.newRoomTurnTime?.value || '20', 10);
      const mode = DOM.newRoomGameMode?.value || 'nhat_nhi_ba_bet';
      const drawInterval = parseInt(DOM.newRoomDrawInterval?.value || '4', 10);
      const maxSheets = parseInt(DOM.newRoomMaxSheets?.value || '2', 10);
      const allowBots = DOM.newRoomAllowBots?.checked !== false;
      const isPrivate = !!DOM.newRoomPrivate?.checked;
      const isLotoTv = gameType === 'loto' && !!DOM.newRoomLotoTv?.checked;

      DOM.createRoomModal?.classList.remove('open');

      if (state.isEditingExistingRoom && state.room && state.isHost) {
        Object.assign(state.room, { name, bet, maxPlayers, turnTime, mode, drawInterval, maxSheets, allowBots, isPrivate });
        DOM.tableRoomName.textContent = state.room.name;
        DOM.tableRoomBet.textContent = `${state.room.bet.toLocaleString('vi-VN')} điểm`;
        realtime.broadcast({
          type: 'ROOM_CONFIG_UPDATED',
          config: { name, bet, maxPlayers, turnTime, mode, drawInterval, maxSheets, allowBots, isPrivate }
        });
        publishHostLobbySummary();
        renderTableSeats();
        showToast('⚙️ Đã lưu cài đặt phòng!');
        return;
      }

      // Create brand new independent room!
      const roomId = generateRoomCode(gameType);
      const roomConfig = {
        id: roomId,
        name,
        gameType,
        hostId: state.user.id,
        hostName: state.user.name,
        hostAvatar: state.user.avatar,
        bet,
        maxPlayers,
        turnTime,
        mode,
        drawInterval,
        maxSheets,
        allowBots,
        isPrivate,
        tvId: isLotoTv ? state.user.id : null,
        status: 'waiting'
      };

      await enterRoomAsHost(roomConfig);
    };
  }

  // Invite Modal buttons
  if (DOM.btnCloseInviteModal) DOM.btnCloseInviteModal.onclick = () => DOM.inviteModal?.classList.remove('open');
  if (DOM.btnDoneInviteModal) DOM.btnDoneInviteModal.onclick = () => DOM.inviteModal?.classList.remove('open');
  if (DOM.btnCopyRoomCodeOnly) {
    DOM.btnCopyRoomCodeOnly.onclick = () => {
      if (!state.room) return;
      sound.playClick();
      copyToClipboard(state.room.id, `📋 Đã chép mã phòng: ${state.room.id}`);
    };
  }
  if (DOM.btnCopyInviteUrl) {
    DOM.btnCopyInviteUrl.onclick = () => {
      if (!state.room) return;
      sound.playClick();
      copyToClipboard(getInviteUrl(state.room.id), `🔗 Đã sao chép link mời phòng ${state.room.id}!`);
    };
  }
  if (DOM.btnNativeShareInvite) {
    DOM.btnNativeShareInvite.onclick = async () => {
      if (!state.room || !navigator.share) return;
      try {
        await navigator.share({
          title: `${state.room.name} (${state.room.id})`,
          text: `Vào chơi ${state.room.gameType === 'loto' ? 'Lô Tô Tân Tân' : 'Tiến Lên Chặt Heo'} cùng ${state.user.name}! Mã phòng: ${state.room.id}`,
          url: getInviteUrl(state.room.id)
        });
      } catch {}
    };
  }
}

function renderLobbyRoomsList(rooms = []) {
  if (!DOM.roomsListContainer) return;

  const publicRooms = rooms.filter(r => !r.isPrivate);
  const tlmnCount = publicRooms.filter(r => r.gameType !== 'loto').length;
  const lotoCount = publicRooms.filter(r => r.gameType === 'loto').length;

  if (DOM.countRoomsAll) DOM.countRoomsAll.textContent = String(publicRooms.length);
  if (DOM.countRoomsTienlen) DOM.countRoomsTienlen.textContent = String(tlmnCount);
  if (DOM.countRoomsLoto) DOM.countRoomsLoto.textContent = String(lotoCount);

  const filtered = publicRooms.filter(r => {
    if (state.lobbyFilter === 'tienlen') return r.gameType !== 'loto';
    if (state.lobbyFilter === 'loto') return r.gameType === 'loto';
    return true;
  });

  if (filtered.length === 0) {
    DOM.roomsListContainer.innerHTML = `
      <div class="lobby-empty-state">
        <div style="font-size: 2.6rem; margin-bottom: 8px;">🎲</div>
        <h3 style="color: #0f172a; font-size: 1.05rem; margin-bottom: 4px;">Chưa có phòng công khai nào đang mở</h3>
        <p style="font-size: 0.88rem; margin-bottom: 14px;">
          Hãy bấm <b>"➕ Tạo Phòng Mới"</b> để mở bàn Tiến Lên hoặc Lô Tô và gửi link mời bạn bè vào chơi!
        </p>
      </div>
    `;
    return;
  }

  DOM.roomsListContainer.innerHTML = '';
  filtered.forEach(room => {
    const isLoto = room.gameType === 'loto';
    const isPlaying = room.status === 'playing';
    const pCount = room.playerCount || 1;
    const maxP = room.maxPlayers || (isLoto ? 8 : 4);

    const card = document.createElement('div');
    card.className = `room-card ${isLoto ? 'room-loto' : 'room-tienlen'}`;
    card.innerHTML = `
      <div class="room-card-top">
        <span class="room-game-tag ${isLoto ? 'tag-loto' : 'tag-tienlen'}">
          ${isLoto ? '🎱 Lô Tô Tân Tân' : '🃏 Tiến Lên Miền Nam'}
        </span>
        <span class="room-code-badge">${room.id}</span>
      </div>
      <div class="room-card-title">${escapeHtml(room.name || 'Phòng Giao Lưu')}</div>
      <div class="room-card-meta">
        <span>⭐ ${(room.bet || 1).toLocaleString('vi-VN')} điểm/ván</span>
        <span>👥 ${pCount}/${maxP} người</span>
        <span>${isPlaying ? '🔥 Đang đấu' : '🟢 Đang chờ'}</span>
      </div>
      <div class="room-card-footer">
        <span class="room-host-chip">
          <span>${room.hostAvatar || '👑'}</span>
          <span>Chủ: ${escapeHtml(room.hostName || 'Chủ phòng')}</span>
        </span>
        <button type="button" class="${isLoto ? 'btn-loto-primary' : 'btn-gold'}" style="padding: 7px 14px; font-size: 0.82rem;">
          Vào Phòng ➔
        </button>
      </div>
    `;

    const joinBtn = card.querySelector('button');
    joinBtn.onclick = () => {
      sound.playClick();
      joinRoomByCodeOrSummary(room.id, room);
    };

    DOM.roomsListContainer.appendChild(card);
  });
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function publishHostLobbySummary() {
  if (!state.isHost || !state.room) return;
  const playerCount = state.room.gameType === 'loto'
    ? state.loto.players.length
    : state.seats.filter(Boolean).length;

  const summary = {
    id: state.room.id,
    name: state.room.name,
    gameType: state.room.gameType,
    hostId: state.user.id,
    hostName: state.user.name,
    hostAvatar: state.user.avatar,
    bet: state.room.bet,
    maxPlayers: state.room.maxPlayers,
    playerCount: Math.max(1, playerCount),
    isPrivate: !!state.room.isPrivate,
    status: state.gameStatus
  };

  if (summary.isPrivate) {
    realtime.unpublishHostedRoom(summary.id);
  } else {
    realtime.publishHostedRoom(summary);
  }
}

/* ============================================================================
   ENTERING / JOINING / LEAVING MULTIPLE ROOMS
   ============================================================================ */

/** A server is configured but this device is not connected to it (tabs of one browser still work). */
function isRoomOffline() {
  return !!CONFIG.SUPABASE_URL && !realtime.isRoomOnline;
}

async function enterRoomAsHost(roomConfig) {
  if (!requireAuthenticated()) return;
  resetActiveGameStates();

  state.room = roomConfig;
  state.isHost = true;
  state.gameStatus = 'waiting';

  // Update browser URL so copying address bar also works as direct invite link!
  window.history.replaceState({}, '', `?room=${encodeURIComponent(roomConfig.id)}`);

  await realtime.joinRoom(roomConfig.id, {
    id: state.user.id,
    name: state.user.name,
    avatar: state.user.avatar,
    isHost: true,
    room: roomConfig
  });

  if (roomConfig.gameType === 'loto') {
    initLotoRoomAsHost();
    showScreen('lotoScreen');
  } else {
    state.isSpectator = false;
    state.mySeatIndex = 0;
    state.seats = [
      {
        id: state.user.id,
        name: state.user.name,
        avatar: state.user.avatar,
        roomScore: 0,
        isBot: false,
        isReady: true,
        isHost: true,
        cardCount: 0
      },
      null,
      null,
      null
    ];
    updateTienLenTopBar();
    showScreen('gameScreen');
    renderTableSeats();
    updateGameControls();
  }

  publishHostLobbySummary();
  addChatMessage('Hệ thống', `👑 Bạn đã tạo phòng ${roomConfig.id}. Bấm "🔗 Mời bạn bè" để gửi link vào bàn!`);
  showToast(isRoomOffline()
    ? '📡 Không kết nối được máy chủ: máy khác chưa thể vào phòng này!'
    : `🎉 Đã tạo phòng ${roomConfig.id}!`);
}

async function joinRoomByCodeOrSummary(roomCode, knownSummary = null) {
  if (!requireAuthenticated()) return;
  const cleanCode = (roomCode || '').trim().toUpperCase();
  if (!cleanCode) return;

  resetActiveGameStates();
  showToast(`🔄 Đang kết nối vào phòng ${cleanCode}...`);

  // Join the room's realtime channel to discover its Host & live state
  await realtime.joinRoom(cleanCode, {
    id: state.user.id,
    name: state.user.name,
    avatar: state.user.avatar,
    isHost: false
  });

  // Query host for full room sync
  let syncedData = null;
  const onSync = (payload) => {
    if (!payload.targetId || payload.targetId === state.user.id) {
      syncedData = payload;
    }
  };
  realtime.on('TABLE_SYNC_REPLY', onSync);

  // Ask the host up to 4 times: on mobile networks one request or its reply can get lost
  for (let attempt = 0; attempt < 4 && !syncedData; attempt++) {
    realtime.broadcast({
      type: 'REQUEST_TABLE_SYNC',
      requesterId: state.user.id,
      player: {
        id: state.user.id,
        name: state.user.name,
        avatar: state.user.avatar
      }
    });
    const startWait = Date.now();
    while (!syncedData && Date.now() - startWait < 1400) {
      await new Promise(r => setTimeout(r, 80));
    }
    if (isRoomOffline()) break; // no server: asking again cannot help
  }

  // Remove temporary one-off listener
  const arr = realtime.listeners.get('TABLE_SYNC_REPLY') || [];
  const idx = arr.indexOf(onSync);
  if (idx !== -1) arr.splice(idx, 1);

  // Also check Supabase presence if broadcast didn't return yet
  if (!syncedData && Array.isArray(realtime.presenceList)) {
    const hostPres = realtime.presenceList.find(p => p.isHost && p.room);
    if (hostPres?.room) {
      syncedData = { room: hostPres.room };
    }
  }

  if (!syncedData || !syncedData.room) {
    const offline = isRoomOffline();
    await realtime.leaveRoom();
    realtime.removeStoredLocalRoom(cleanCode);
    realtime.lobbyRooms.delete(cleanCode);
    renderLobbyRoomsList(realtime.getActiveRooms());
    window.history.replaceState({}, '', window.location.pathname);
    showScreen('lobbyScreen');
    showToast(offline
      ? '📡 Không kết nối được máy chủ nên chưa vào được phòng. Hãy thử lại sau!'
      : `❌ Không tìm thấy phòng "${cleanCode}" hoặc chủ phòng đã đóng bàn!`);
    return;
  }

  // Room exists! Apply synced state
  state.room = syncedData.room;
  state.isHost = (state.room.hostId === state.user.id);
  state.gameStatus = syncedData.gameStatus || 'waiting';
  window.history.replaceState({}, '', `?room=${encodeURIComponent(state.room.id)}`);

  if (state.room.gameType === 'loto') {
    enterSyncedLotoRoom(syncedData);
    showScreen('lotoScreen');
  } else {
    enterSyncedTienLenRoom(syncedData);
    showScreen('gameScreen');
  }

  showToast(`🎮 Đã vào phòng ${state.room.name} (${state.room.id})!`);
}

function enterSyncedTienLenRoom(syncedData) {
  state.seats = Array.isArray(syncedData.seats) ? syncedData.seats : [null, null, null, null];
  state.activeTrick = syncedData.activeTrick || null;
  state.turnIndex = syncedData.turnIndex || 0;
  state.isFirstTrickOfGame = syncedData.isFirstTrickOfGame ?? true;

  // Check if user already had a seat, otherwise claim first open seat if game is waiting
  let myIdx = state.seats.findIndex(s => s && s.id === state.user.id);
  const maxP = state.room.maxPlayers || 4;

  if (myIdx === -1 && state.gameStatus === 'waiting') {
    for (let i = 0; i < maxP; i++) {
      if (!state.seats[i]) {
        myIdx = i;
        break;
      }
    }
    if (myIdx !== -1) {
      const mePlayer = {
        id: state.user.id,
        name: state.user.name,
        avatar: state.user.avatar,
        roomScore: 0,
        isBot: false,
        isReady: false,
        isHost: false,
        cardCount: 0
      };
      state.seats[myIdx] = mePlayer;
      state.mySeatIndex = myIdx;
      state.isSpectator = false;
      state.isReady = false;

      realtime.broadcast({
        type: 'PLAYER_TOOK_SLOT',
        seatIndex: myIdx,
        player: mePlayer
      });
    } else {
      state.mySeatIndex = -1;
      state.isSpectator = true;
    }
  } else if (myIdx !== -1) {
    state.mySeatIndex = myIdx;
    state.isSpectator = false;
  } else {
    state.mySeatIndex = -1;
    state.isSpectator = true;
  }

  updateTienLenTopBar();
  renderTableSeats();
  updateGameControls();
  if (state.activeTrick && state.activeTrick.cards) {
    const trickCards = state.activeTrick.cards.map(c => new Card(c.rank, c.suit));
    renderTrickPile(trickCards, state.activeTrick.name, state.seats[state.activeTrick.playerIndex]?.name || 'Người chơi');
  }
  addChatMessage('Hệ thống', state.isSpectator
    ? '👁️ Bàn đang đấu hoặc đã đủ người, bạn đang xem với tư cách Khán Giả.'
    : `🪑 Bạn đã ngồi vào Ghế số ${state.mySeatIndex + 1}. Hãy bấm Sẵn sàng!`);
}

function updateTienLenTopBar() {
  if (!state.room) return;
  if (DOM.tableRoomName) DOM.tableRoomName.textContent = state.room.name;
  if (DOM.tableRoomCode) DOM.tableRoomCode.textContent = state.room.id;
  if (DOM.tableRoomBet) DOM.tableRoomBet.textContent = `${(state.room.bet || 1).toLocaleString('vi-VN')} điểm`;
}

async function leaveCurrentRoom(silent = false) {
  clearInterval(state.turnTimerInterval);
  stopLotoAutoDraw();
  clearLotoPendingTimers();

  if (state.room) {
    const roomId = state.room.id;
    const isLoto = state.room.gameType === 'loto';

    if (state.isHost) {
      // Transfer host to another human if one is present; otherwise close the room!
      let nextHuman = null;
      let nextSeatIdx = -1;

      if (isLoto) {
        nextHuman = state.loto.players.find(p => !p.isBot && p.id !== state.user?.id);
      } else {
        nextSeatIdx = state.seats.findIndex(s => s && !s.isBot && s.id !== state.user?.id);
        if (nextSeatIdx !== -1) nextHuman = state.seats[nextSeatIdx];
      }

      if (nextHuman) {
        realtime.broadcast({
          type: 'TRANSFER_HOST',
          newHostId: nextHuman.id,
          newHostName: nextHuman.name,
          targetSeat: nextSeatIdx,
          leavingHostId: state.user?.id
        });
        realtime.broadcast({
          type: 'PLAYER_LEFT_ROOM',
          playerId: state.user?.id,
          playerName: state.user?.name,
          seatIndex: state.mySeatIndex
        });
        await realtime.unpublishHostedRoom(roomId);
      } else {
        realtime.broadcast({
          type: 'ROOM_CLOSED_BY_HOST',
          roomId
        });
        await realtime.unpublishHostedRoom(roomId);
      }
    } else {
      realtime.broadcast({
        type: 'PLAYER_LEFT_ROOM',
        playerId: state.user?.id,
        playerName: state.user?.name,
        seatIndex: state.mySeatIndex
      });
    }
  }

  await realtime.leaveRoom();
  resetActiveGameStates();
  window.history.replaceState({}, '', window.location.pathname);

  if (!silent) {
    showScreen('lobbyScreen');
    renderLobbyRoomsList(realtime.getActiveRooms());
    showToast('🚪 Đã rời phòng và quay về sảnh chính.');
  }
}

function resetActiveGameStates() {
  clearInterval(state.turnTimerInterval);
  stopLotoAutoDraw();
  state.room = null;
  state.isHost = false;
  state.seats = [null, null, null, null];
  state.mySeatIndex = 0;
  state.isSpectator = false;
  state.gameStatus = 'waiting';
  state.turnIndex = 0;
  state.activeTrick = null;
  state.passedSeats.clear();
  state.hand = [];
  state.botHands = [[], [], [], []];
  state.selectedCards.clear();
  state.winners = [];
  state.myPendingLeaveSeat = false;
  state.pendingJoinSeatIndex = null;
  state.isReady = false;

  clearLotoPendingTimers();
  state.loto.players = [];
  setLotoDrawnNumbers([]);
  state.loto.pool = [];
  state.loto.markedNumbers.clear();
  state.loto.isAutoPaused = false;
  state.loto.matchId = null;
  state.loto.syncRequestedAt = 0;
  state.loto.tvMode = false;
  applyLotoLayout();

  if (DOM.chatMessages) {
    DOM.chatMessages.innerHTML = `<div class="chat-msg-item"><span class="chat-msg-sender">Hệ thống:</span> Chào mừng vào phòng chơi!</div>`;
  }
}

/* ============================================================================
   GAME 2: LÔ TÔ TÂN TÂN REALTIME ENGINE & AUTHENTIC IMAGE OVERLAYS
   ============================================================================ */

function initLotoRoomAsHost() {
  state.loto.players = [];
  state.loto.tvMode = state.room.tvId === state.user.id;
  if (!state.loto.tvMode) addMeToLotoRoom();
  setLotoDrawnNumbers([]);
  state.loto.markedNumbers.clear();
  state.loto.pool = [];
  renderAllLotoUI();
}

function enterSyncedLotoRoom(syncedData) {
  const isSameMatch = !!syncedData.lotoMatchId && syncedData.lotoMatchId === state.loto.matchId;
  state.loto.matchId = syncedData.lotoMatchId || null;
  state.loto.players = Array.isArray(syncedData.lotoPlayers) ? syncedData.lotoPlayers : [];
  setLotoDrawnNumbers(Array.isArray(syncedData.lotoDrawnNumbers) ? syncedData.lotoDrawnNumbers : []);
  // Catching up inside the same match keeps the numbers the player already marked
  if (!isSameMatch) state.loto.markedNumbers.clear();

  if (state.loto.autoMark) {
    state.loto.drawnNumbers.forEach(n => state.loto.markedNumbers.add(n));
  }

  if (state.pendingLotoTv || state.loto.tvMode) {
    state.pendingLotoTv = false;
    enterLotoTvMode();
  } else if (!getMyLotoPlayer()) {
    addMeToLotoRoom();
  }

  renderAllLotoUI();
}

/** Take a seat with the first free sheet and tell the room. */
function addMeToLotoRoom() {
  const takenSheets = new Set(state.loto.players.flatMap(p => p.sheetIds || []));
  const freeSheet = LOTO_SHEETS.find(s => !takenSheets.has(s.id)) || LOTO_SHEETS[0];
  const me = {
    id: state.user.id,
    name: state.user.name,
    avatar: state.user.avatar,
    isHost: state.isHost,
    isBot: false,
    roomScore: 0,
    sheetIds: [freeSheet.id],
    waitingNumbers: []
  };
  state.loto.players.push(me);
  realtime.broadcast({ type: 'LOTO_PLAYER_JOINED', player: me });
}

/* ---- TV mode: one device shows the called numbers, every phone shows only its own ticket ---- */

function enterLotoTvMode() {
  state.loto.tvMode = true;
  state.room.tvId = state.user.id;
  state.loto.players = state.loto.players.filter(p => p.id !== state.user.id);
  realtime.broadcast({ type: 'LOTO_TV_MODE', playerId: state.user.id, on: true });
  // Reloading the page brings this screen back as the TV
  window.history.replaceState({}, '', `?room=${encodeURIComponent(state.room.id)}&tv=1`);
}

function toggleLotoTvMode() {
  if (state.gameStatus === 'playing') {
    showToast('⚠️ Hãy bật/tắt màn hình TV trước khi quay số!');
    return;
  }
  if (state.loto.tvMode) {
    state.loto.tvMode = false;
    state.room.tvId = null;
    realtime.broadcast({ type: 'LOTO_TV_MODE', playerId: state.user.id, on: false });
    addMeToLotoRoom();
    window.history.replaceState({}, '', `?room=${encodeURIComponent(state.room.id)}`);
  } else if (state.room.tvId) {
    showToast('📺 Phòng này đã có một màn hình TV rồi!');
    return;
  } else {
    enterLotoTvMode();
  }
  if (state.isHost) publishHostLobbySummary();
  renderAllLotoUI();
}

/** My screen is only my ticket, marked automatically: the TV calls the numbers. */
function isLotoTicketOnly() {
  return state.room?.gameType === 'loto' && !!state.room.tvId && !state.loto.tvMode;
}

function applyLotoLayout() {
  const tv = state.loto.tvMode;
  document.body.classList.toggle('loto-tv', tv);
  document.body.classList.toggle('loto-ticket-playing', isLotoTicketOnly() && state.gameStatus === 'playing');
  DOM.lotoScreen?.classList.toggle('tv-mode', tv);
  DOM.lotoScreen?.classList.toggle('ticket-only', isLotoTicketOnly());
  DOM.lotoScreen?.classList.toggle('is-host-user', state.isHost);
  DOM.lotoScreen?.classList.toggle('is-playing', state.gameStatus === 'playing');
  if (DOM.btnLotoTv) DOM.btnLotoTv.textContent = tv ? '📱 Tắt TV' : '📺 Chiếu TV';
  if (tv) {
    if (DOM.lotoTvRoomCode) DOM.lotoTvRoomCode.textContent = state.room.id;
    renderQr(DOM.lotoTvQr, getInviteUrl(state.room.id));
  } else {
    DOM.lotoTvAlert?.classList.remove('show');
  }
}

/** Big banner + voice on the TV. */
function announceOnLotoTv(text, spoken = text) {
  if (!state.loto.tvMode || !DOM.lotoTvAlert) return;
  DOM.lotoTvAlert.textContent = text;
  DOM.lotoTvAlert.classList.add('show');
  clearTimeout(DOM.lotoTvAlert._timer);
  DOM.lotoTvAlert._timer = setTimeout(() => DOM.lotoTvAlert.classList.remove('show'), 3800);
  if (state.loto.voiceEnabled) sound.speak(spoken);
}

function getMyLotoPlayer() {
  if (!state.user) return null;
  return state.loto.players.find(p => p.id === state.user.id) || null;
}

function setupLotoControls() {
  // Build Master 1..90 Grid once
  if (DOM.lotoMasterGrid) {
    DOM.lotoMasterGrid.innerHTML = '';
    for (let n = 1; n <= 90; n++) {
      const cell = document.createElement('div');
      cell.className = 'master-num-cell';
      cell.id = `loto-master-num-${n}`;
      cell.textContent = String(n);
      DOM.lotoMasterGrid.appendChild(cell);
    }
  }

  if (DOM.btnLotoInvite) DOM.btnLotoInvite.onclick = openInviteModal;
  if (DOM.lotoRoomInfoBox) DOM.lotoRoomInfoBox.onclick = openInviteModal;
  if (DOM.btnLotoChat) {
    DOM.btnLotoChat.onclick = () => {
      sound.playClick();
      DOM.chatDrawer?.classList.toggle('open');
    };
  }
  if (DOM.btnLotoTv) {
    DOM.btnLotoTv.onclick = () => {
      sound.playClick();
      toggleLotoTvMode();
    };
  }
  if (DOM.btnLotoFullscreen) {
    DOM.btnLotoFullscreen.onclick = () => {
      if (document.fullscreenElement) document.exitFullscreen();
      else document.documentElement.requestFullscreen?.().catch(() => {});
    };
  }
  if (DOM.btnLotoLeaveRoom) {
    DOM.btnLotoLeaveRoom.onclick = () => {
      sound.playClick();
      leaveCurrentRoom();
    };
  }
  if (DOM.btnLotoAdjustScores) {
    DOM.btnLotoAdjustScores.onclick = () => {
      sound.playClick();
      openHostAdjustScoreModal();
    };
  }

  if (DOM.lotoVoiceCheckbox) {
    DOM.lotoVoiceCheckbox.onchange = () => {
      state.loto.voiceEnabled = DOM.lotoVoiceCheckbox.checked;
    };
  }

  if (DOM.lotoAutoMarkCheckbox) {
    DOM.lotoAutoMarkCheckbox.onchange = () => {
      state.loto.autoMark = DOM.lotoAutoMarkCheckbox.checked;
      if (state.loto.autoMark) {
        state.loto.drawnNumbers.forEach(n => state.loto.markedNumbers.add(n));
        renderLotoActiveTickets();
        evaluateMyLotoProgress();
      }
    };
  }

  if (DOM.btnLotoAddBot) {
    DOM.btnLotoAddBot.onclick = () => {
      if (!state.isHost || state.gameStatus === 'playing') return;
      const maxP = state.room?.maxPlayers || 8;
      if (state.loto.players.length >= maxP) {
        showToast('⚠️ Phòng Lô Tô đã đạt số người tối đa!');
        return;
      }
      const takenSheets = new Set(state.loto.players.flatMap(p => p.sheetIds || []));
      const freeSheet = LOTO_SHEETS.find(s => !takenSheets.has(s.id));
      if (!freeSheet) {
        showToast('⚠️ Cả 16 tờ vé Lô Tô đã có người chọn!');
        return;
      }
      const botNames = ['Cô Ba Sài Gòn', 'Chú Tư Lô Tô', 'Bé Đào Hội Xuân', 'Anh Bảy Tài Lộc', 'Thím Năm Tân Tân'];
      const botAvatars = ['🦊', '🐼', '🦁', '🤠', '🐯'];
      const idx = state.loto.players.length;
      const bot = {
        id: `loto_bot_${Date.now()}_${idx}`,
        name: botNames[idx % botNames.length],
        avatar: botAvatars[idx % botAvatars.length],
        isHost: false,
        isBot: true,
        roomScore: 0,
        sheetIds: [freeSheet.id],
        waitingNumbers: []
      };
      state.loto.players.push(bot);
      sound.playClick();
      broadcastLotoRoster();
      publishHostLobbySummary();
      renderAllLotoUI();
      showToast(`🤖 Đã thêm Bot ${bot.name} (${freeSheet.name})`);
    };
  }

  if (DOM.btnSwitchTicketModal) {
    DOM.btnSwitchTicketModal.onclick = () => {
      if (state.gameStatus === 'playing') {
        showToast('⚠️ Đang trong ván quay số, không thể đổi vé!');
        return;
      }
      sound.playClick();
      if (DOM.lotoPickerPanel) {
        DOM.lotoPickerPanel.style.display = DOM.lotoPickerPanel.style.display === 'none' ? 'block' : 'none';
      }
    };
  }

  if (DOM.btnLotoStartGame) {
    DOM.btnLotoStartGame.onclick = () => startLotoMatchAsHost();
  }

  if (DOM.btnLotoDrawNext) {
    DOM.btnLotoDrawNext.onclick = () => hostDrawNextLotoBall();
  }

  if (DOM.btnLotoToggleAuto) {
    DOM.btnLotoToggleAuto.onclick = () => {
      if (!state.isHost || state.gameStatus !== 'playing') return;
      sound.playClick();
      state.loto.isAutoPaused = !state.loto.isAutoPaused;
      if (state.loto.isAutoPaused) {
        stopLotoAutoDraw();
      } else {
        scheduleLotoAutoDraw();
      }
      renderLotoCallerControls();
    };
  }

  if (DOM.btnShoutKinh) {
    DOM.btnShoutKinh.onclick = () => handlePlayerShoutKinh();
  }
}

function toggleSelectLotoSheet(sheetId) {
  if (state.gameStatus === 'playing') {
    showToast('⚠️ Ván Lô Tô đang diễn ra, bạn chỉ có thể đổi vé trước khi quay số!');
    return;
  }
  const me = getMyLotoPlayer();
  if (!me) return;

  // Check if taken by someone else
  const owner = state.loto.players.find(p => p.id !== me.id && (p.sheetIds || []).includes(sheetId));
  if (owner) {
    showToast(`⚠️ Tờ vé này đã được ${owner.name} chọn rồi!`);
    return;
  }

  sound.playClick();
  const maxSheets = state.room?.maxSheets || 2;
  const current = [...(me.sheetIds || [])];
  const existingIdx = current.indexOf(sheetId);

  if (existingIdx !== -1) {
    if (current.length <= 1) {
      showToast('ℹ️ Bạn cần giữ ít nhất 1 tờ vé để tham gia ván đấu!');
      return;
    }
    current.splice(existingIdx, 1);
  } else {
    if (current.length >= maxSheets) {
      // Replace oldest selected sheet smoothly
      current.shift();
    }
    current.push(sheetId);
  }

  me.sheetIds = current;
  realtime.broadcast({
    type: 'LOTO_SELECT_SHEETS',
    playerId: me.id,
    sheetIds: current
  });
  renderAllLotoUI();
}

function broadcastLotoRoster() {
  realtime.broadcast({
    type: 'LOTO_ROSTER_SYNC',
    players: state.loto.players
  });
}

function startLotoMatchAsHost() {
  if (!state.isHost) return;
  if (state.loto.players.length < 2) {
    showToast('⚠️ Cần ít nhất 2 người chơi (hoặc bấm "+Bot") để bắt đầu hội Lô Tô!');
    return;
  }
  const noTicketPlayer = state.loto.players.find(p => !p.sheetIds || p.sheetIds.length === 0);
  if (noTicketPlayer) {
    showToast(`⚠️ ${noTicketPlayer.name} chưa chọn tờ vé Lô Tô nào!`);
    return;
  }

  sound.playFanfare();
  state.gameStatus = 'playing';
  clearLotoPendingTimers();
  state.loto.pool = createLotoPool();
  setLotoDrawnNumbers([]);
  state.loto.markedNumbers.clear();
  state.loto.isAutoPaused = false;
  state.loto.matchId = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  refreshLotoWaiting();

  realtime.broadcast({
    type: 'LOTO_GAME_STARTED',
    matchId: state.loto.matchId,
    players: state.loto.players
  });

  publishHostLobbySummary();
  renderAllLotoUI();
  addChatMessage('Hội Lô Tô', '🎊 Ván Lô Tô bắt đầu! Lồng cầu chuẩn bị quay con số đầu tiên...');

  // Draw first ball after 1.1s
  state.loto.startTimer = setTimeout(() => {
    if (state.isHost && state.gameStatus === 'playing') {
      hostDrawNextLotoBall();
      scheduleLotoAutoDraw();
    }
  }, 1100);
}

function clearLotoPendingTimers() {
  clearTimeout(state.loto.startTimer);
  clearTimeout(state.loto.botWinTimer);
  state.loto.startTimer = null;
  state.loto.botWinTimer = null;
}

function stopLotoAutoDraw() {
  if (state.loto.autoDrawTimer) {
    clearInterval(state.loto.autoDrawTimer);
    state.loto.autoDrawTimer = null;
  }
}

function scheduleLotoAutoDraw() {
  stopLotoAutoDraw();
  const intervalSec = state.room?.drawInterval ?? 4;
  if (!state.isHost || state.gameStatus !== 'playing' || intervalSec <= 0 || state.loto.isAutoPaused) {
    return;
  }
  state.loto.autoDrawTimer = setInterval(() => {
    if (!state.isHost || state.gameStatus !== 'playing' || state.loto.isAutoPaused) {
      stopLotoAutoDraw();
      return;
    }
    hostDrawNextLotoBall();
  }, intervalSec * 1000);
}

function hostDrawNextLotoBall() {
  if (!state.isHost || state.gameStatus !== 'playing') return;
  if (state.loto.pool.length === 0) {
    stopLotoAutoDraw();
    showToast('🎱 Đã bốc hết cả 90 con số!');
    return;
  }

  const nextNum = state.loto.pool.shift();
  applyLotoBallDrawn(nextNum);

  // `seq` lets clients notice a missed ball and ask for the full state only then
  realtime.broadcast({
    type: 'LOTO_BALL_DRAWN',
    matchId: state.loto.matchId,
    seq: state.loto.drawnNumbers.length,
    number: nextNum
  });

  // Check Bot players on Host: bots auto-track waiting numbers & claim Kinh after realistic reaction delay
  checkLotoBotsAfterDraw();
}

function setLotoDrawnNumbers(numbers) {
  state.loto.drawnNumbers = [...numbers];
  lotoTracker.reset();
  numbers.forEach(n => lotoTracker.draw(n));
}

/** Ask the host for the full room state after a missed message or a reconnect. */
function requestLotoResync() {
  if (state.isHost || state.room?.gameType !== 'loto') return;
  const now = Date.now();
  if (now - state.loto.syncRequestedAt < 1500) return; // one request in flight
  state.loto.syncRequestedAt = now;
  realtime.broadcast({ type: 'REQUEST_TABLE_SYNC', requesterId: state.user.id });
}

/**
 * Recompute who is waiting ("Đợi"/"cân": one number away from Kinh) from the host's draws.
 * Returns the players whose waiting numbers changed.
 */
function refreshLotoWaiting() {
  return state.loto.players.filter(p => {
    const next = lotoTracker.waitingNumbers(p.sheetIds);
    const changed = next.join(',') !== (p.waitingNumbers || []).join(',');
    p.waitingNumbers = next;
    return changed;
  });
}

function applyLotoBallDrawn(number) {
  if (!lotoTracker.draw(number)) return;
  state.loto.drawnNumbers.push(number);

  const ticketOnly = isLotoTicketOnly();
  if (state.loto.autoMark || ticketOnly) {
    state.loto.markedNumbers.add(number);
  }

  // With a TV in the room only the TV calls out, not every phone at once
  if (!ticketOnly) sound.playLotoBall(number, state.loto.voiceEnabled);

  if (DOM.lotoCurrentBall) {
    DOM.lotoCurrentBall.textContent = String(number);
    DOM.lotoCurrentBall.classList.remove('pop');
    void DOM.lotoCurrentBall.offsetWidth;
    DOM.lotoCurrentBall.classList.add('pop');
  }
  if (DOM.lotoChantText) {
    DOM.lotoChantText.textContent = getLotoChant(number);
  }
  if (DOM.lotoDrawnCount) {
    DOM.lotoDrawnCount.textContent = String(state.loto.drawnNumbers.length);
  }

  const masterCell = document.getElementById(`loto-master-num-${number}`);
  if (masterCell) masterCell.classList.add('drawn');

  const waitingBefore = new Map(state.loto.players.map(p => [p.id, p.waitingNumbers || []]));
  const changedPlayers = refreshLotoWaiting();
  changedPlayers.forEach(p => {
    if (p.id !== state.user?.id && p.waitingNumbers.length > 0) {
      addChatMessage('Báo Đợi', `🔥 ${p.name} đang ĐỢI (${p.waitingNumbers.length} hàng sắp Kinh)!`);
    }
  });
  const newlyWaiting = changedPlayers.filter(p =>
    p.waitingNumbers.some(n => !waitingBefore.get(p.id).includes(n))
  );
  if (newlyWaiting.length > 0) {
    announceOnLotoTv(
      `🔥 ${newlyWaiting.map(p => p.waitingNumbers.length > 1 ? `${p.name} (${p.waitingNumbers.length} số)` : p.name).join(', ')} ĐANG CÂN!`,
      `${newlyWaiting.map(p => p.name).join(', ')} đang cân`
    );
  }

  renderLotoRecentBalls();
  renderLotoPlayersList();
  renderLotoActiveTickets();
  evaluateMyLotoProgress();
}

function isLotoRowMarked(row) {
  return row.numbers.every(n => state.loto.markedNumbers.has(n));
}

function evaluateMyLotoProgress() {
  const me = getMyLotoPlayer();
  if (!me || state.gameStatus !== 'playing') {
    if (DOM.btnShoutKinh) DOM.btnShoutKinh.disabled = true;
    if (DOM.lotoWaitingAlert) DOM.lotoWaitingAlert.style.display = 'none';
    return;
  }

  const winningRows = lotoTracker.winningRows(me.sheetIds);
  const hasWinningRowDrawn = winningRows.length > 0;
  const hasWinningRowMarked = winningRows.some(isLotoRowMarked);
  const waitArr = me.waitingNumbers || [];

  if (DOM.lotoWaitingAlert && DOM.lotoWaitingNumbersList) {
    if (waitArr.length > 0) {
      DOM.lotoWaitingNumbersList.textContent = waitArr.join(', ');
      DOM.lotoWaitingAlert.style.display = 'block';
    } else {
      DOM.lotoWaitingAlert.style.display = 'none';
    }
  }

  // Enable HÔ KINH button once player has marked all 5 numbers of a completed row (or drawn if autoMark)
  if (DOM.btnShoutKinh) {
    DOM.btnShoutKinh.disabled = !hasWinningRowMarked;
    if (hasWinningRowDrawn && !hasWinningRowMarked) {
      DOM.btnShoutKinh.textContent = '👆 Hãy đánh dấu đủ 5 số hàng thắng để HÔ KINH!';
    } else {
      DOM.btnShoutKinh.textContent = '🎉 HÔ KINH! (5 Số Thẳng Hàng)';
    }
  }
}

function checkLotoBotsAfterDraw() {
  if (!state.isHost || state.gameStatus !== 'playing' || state.loto.botWinTimer) return;

  for (const bot of state.loto.players) {
    if (!bot.isBot) continue;
    const win = lotoTracker.winningRows(bot.sheetIds)[0];
    if (!win) continue;
    // Give human players a fair 1.6s window to shout Kinh first on simultaneous win!
    state.loto.botWinTimer = setTimeout(() => {
      state.loto.botWinTimer = null;
      if (state.gameStatus === 'playing') {
        settleLotoWin(bot.id, win.sheetId, win.numbers);
      }
    }, 1600);
    return;
  }
}

function handlePlayerShoutKinh() {
  if (state.gameStatus !== 'playing') return;
  const me = getMyLotoPlayer();
  if (!me) return;

  let winningSheet = null;
  let winningRow = null;

  for (const sId of (me.sheetIds || [])) {
    const sheet = getSheetById(sId);
    const prog = checkSheetProgress(sheet, state.loto.drawnSet, state.loto.markedNumbers);
    const validWin = prog.winningRows.find(r => r.allMarkedByPlayer);
    if (validWin) {
      winningSheet = sheet;
      winningRow = validWin;
      break;
    }
  }

  if (!winningRow || !winningSheet) {
    showToast('⚠️ Bạn chưa có hàng ngang nào đủ 5 con số đã gọi!');
    return;
  }

  sound.playFanfare();
  if (state.isHost) {
    settleLotoWin(me.id, winningSheet.id, winningRow.numbers);
  } else {
    realtime.broadcast({
      type: 'LOTO_CLAIM_KINH',
      playerId: me.id,
      sheetId: winningSheet.id,
      rowNumbers: winningRow.numbers
    });
  }
}

function settleLotoWin(winnerId, winningSheetId, rowNumbers) {
  if (state.gameStatus !== 'playing') return;
  stopLotoAutoDraw();
  clearLotoPendingTimers();
  state.gameStatus = 'finished';

  const winner = state.loto.players.find(p => p.id === winnerId);
  if (!winner) return;

  const betPerSheet = state.room?.bet || 1;
  let totalPotGain = 0;
  const results = [];

  state.loto.players.forEach(p => {
    if (p.id === winnerId) return;
    const sheetCount = Math.max(1, (p.sheetIds || []).length);
    const loss = sheetCount * betPerSheet;
    p.roomScore = (p.roomScore || 0) - loss;
    totalPotGain += loss;

    results.push({
      name: p.name,
      rankName: 'Thua vé',
      rankClass: 'rank-3',
      metricText: `${sheetCount} tờ vé`,
      deltaCoins: -loss,
      totalRoomScore: p.roomScore,
      details: (p.sheetIds || []).map(id => getSheetById(id).name)
    });
  });

  winner.roomScore = (winner.roomScore || 0) + totalPotGain;
  const winSheetObj = getSheetById(winningSheetId);

  results.unshift({
    name: winner.name,
    rankName: '🏆 KINH!',
    rankClass: 'rank-1',
    metricText: `Bộ số: ${rowNumbers.join(' - ')}`,
    deltaCoins: totalPotGain,
    totalRoomScore: winner.roomScore,
    details: [`Thắng tại ${winSheetObj.name}`]
  });

  state.lastMatchResults = results;

  realtime.broadcast({
    type: 'LOTO_MATCH_FINISHED',
    winnerId,
    winnerName: winner.name,
    winningSheetId,
    rowNumbers,
    results,
    players: state.loto.players
  });

  publishHostLobbySummary();
  renderAllLotoUI();
  showScoreboard(results, false, 'loto');
  announceOnLotoTv(`🏆 ${winner.name} KINH RỒI!`, `${winner.name} kinh rồi`);
  addChatMessage('Hội Lô Tô', `🎉 CHÚC MỪNG ${winner.name} HÔ KINH THÀNH CÔNG (${rowNumbers.join(' - ')})! Ăn trọn +${totalPotGain.toLocaleString('vi-VN')} điểm!`);
}

function renderAllLotoUI() {
  if (!state.room || state.room.gameType !== 'loto') return;

  if (DOM.lotoRoomNameDisplay) DOM.lotoRoomNameDisplay.textContent = state.room.name;
  if (DOM.lotoRoomCodeDisplay) DOM.lotoRoomCodeDisplay.textContent = state.room.id;
  if (DOM.lotoRoomBetDisplay) DOM.lotoRoomBetDisplay.textContent = `${(state.room.bet || 1).toLocaleString('vi-VN')} điểm / tờ`;
  if (DOM.btnLotoAdjustScores) DOM.btnLotoAdjustScores.style.display = state.isHost ? 'inline-flex' : 'none';
  if (DOM.btnLotoAddBot) {
    DOM.btnLotoAddBot.style.display = (state.isHost && state.gameStatus !== 'playing' && state.room.allowBots !== false)
      ? 'inline-flex'
      : 'none';
  }

  applyLotoLayout();
  if (isLotoTicketOnly()) state.loto.drawnNumbers.forEach(n => state.loto.markedNumbers.add(n));
  refreshLotoWaiting();

  // Sync Master 1..90 board
  for (let n = 1; n <= 90; n++) {
    const cell = document.getElementById(`loto-master-num-${n}`);
    if (cell) cell.classList.toggle('drawn', state.loto.drawnSet.has(n));
  }
  if (DOM.lotoDrawnCount) DOM.lotoDrawnCount.textContent = String(state.loto.drawnNumbers.length);
  if (state.loto.drawnNumbers.length === 0) {
    if (DOM.lotoCurrentBall) DOM.lotoCurrentBall.textContent = '--';
    if (DOM.lotoChantText) DOM.lotoChantText.textContent = 'Chọn tờ vé Lô Tô Tân Tân may mắn của bạn để bắt đầu!';
  }

  renderLotoCallerControls();
  renderLotoRecentBalls();
  renderLotoPlayersList();
  renderLotoPickerGallery();
  renderLotoActiveTickets();
  evaluateMyLotoProgress();
}

function renderLotoCallerControls() {
  const isPlaying = state.gameStatus === 'playing';
  if (DOM.lotoStatusBadge) {
    DOM.lotoStatusBadge.textContent = isPlaying ? '🔴 ĐANG QUAY SỐ TRỰC TIẾP' : '⏳ Đang chọn vé trước ván';
    DOM.lotoStatusBadge.classList.toggle('live', isPlaying);
  }

  // Picker visibility: open during waiting, hidden during playing so the ticket paper takes center stage
  if (DOM.lotoPickerPanel) {
    DOM.lotoPickerPanel.style.display = isPlaying ? 'none' : 'block';
  }
  if (DOM.btnSwitchTicketModal) {
    DOM.btnSwitchTicketModal.style.display = (!isPlaying) ? 'inline-flex' : 'none';
  }

  if (!DOM.lotoHostControls) return;
  if (!state.isHost) {
    DOM.lotoHostControls.style.display = 'none';
    return;
  }

  DOM.lotoHostControls.style.display = 'flex';
  const intervalSec = state.room?.drawInterval ?? 4;

  if (!isPlaying) {
    if (DOM.btnLotoStartGame) DOM.btnLotoStartGame.style.display = 'inline-flex';
    if (DOM.btnLotoDrawNext) DOM.btnLotoDrawNext.style.display = 'none';
    if (DOM.btnLotoToggleAuto) DOM.btnLotoToggleAuto.style.display = 'none';
  } else {
    if (DOM.btnLotoStartGame) DOM.btnLotoStartGame.style.display = 'none';
    if (DOM.btnLotoDrawNext) DOM.btnLotoDrawNext.style.display = 'inline-flex';
    if (DOM.btnLotoToggleAuto) {
      if (intervalSec > 0) {
        DOM.btnLotoToggleAuto.style.display = 'inline-flex';
        DOM.btnLotoToggleAuto.textContent = state.loto.isAutoPaused
          ? `▶️ Tiếp tục quay tự động (${intervalSec}s)`
          : `⏸️ Tạm dừng quay tự động (${intervalSec}s)`;
      } else {
        DOM.btnLotoToggleAuto.style.display = 'none';
      }
    }
  }
}

function renderLotoRecentBalls() {
  if (!DOM.lotoRecentBalls) return;
  const recent = state.loto.drawnNumbers.slice(-8).reverse();
  if (recent.length === 0) {
    DOM.lotoRecentBalls.innerHTML = `<span class="recent-placeholder">Chưa có số nào được bốc</span>`;
    return;
  }
  DOM.lotoRecentBalls.innerHTML = recent
    .map((n, idx) => `<span class="mini-ball ${idx === 0 ? 'latest' : ''}">${n}</span>`)
    .join('');
}

// playerId -> { row, html }: rows are only rewritten when their content changes
const lotoPlayerRows = new Map();

function renderLotoPlayersList() {
  if (!DOM.lotoPlayersList) return;
  if (DOM.lotoPlayerCount) DOM.lotoPlayerCount.textContent = String(state.loto.players.length);

  const waitingPlayers = state.loto.players.filter(p => p.waitingNumbers?.length > 0);
  if (DOM.lotoWaitingPlayers) {
    const text = waitingPlayers
      .map(p => `${p.id === state.user?.id ? 'Bạn' : p.name} (${p.waitingNumbers.length})`)
      .join(' • ');
    if (DOM.lotoWaitingPlayers.textContent !== text) DOM.lotoWaitingPlayers.textContent = text;
    DOM.lotoWaitingPlayersBox.style.display = text ? 'block' : 'none';
  }

  const currentIds = new Set(state.loto.players.map(p => p.id));
  lotoPlayerRows.forEach((entry, id) => {
    if (!currentIds.has(id)) {
      entry.row.remove();
      lotoPlayerRows.delete(id);
    }
  });

  state.loto.players.forEach((p, idx) => {
    const waiting = p.waitingNumbers?.length > 0;
    const sheetLabels = (p.sheetIds || []).map(id => getSheetById(id).colorLabel).join(', ') || 'Chưa chọn vé';
    const html = `
      <div class="lp-left">
        <span class="lp-avatar">${p.avatar || '😎'}</span>
        <div class="lp-info">
          <span class="lp-name">
            ${p.isHost ? '👑 ' : ''}${escapeHtml(p.name)}${p.id === state.user?.id ? ' (Bạn)' : ''}
          </span>
          <span class="lp-sheets">🎟️ ${escapeHtml(sheetLabels)} • ${formatScore(p.roomScore || 0)}</span>
        </div>
      </div>
      <div class="lp-right">
        ${waiting ? `<span class="lp-wait-badge">🔥 Đợi (${p.waitingNumbers.length})</span>` : ''}
      </div>
    `;

    let entry = lotoPlayerRows.get(p.id);
    if (!entry) {
      entry = { row: document.createElement('div'), html: null };
      lotoPlayerRows.set(p.id, entry);
    }
    if (entry.html !== html) {
      entry.html = html;
      entry.row.className = `loto-player-row ${waiting ? 'waiting-kinh' : ''}`;
      entry.row.innerHTML = html;
    }
    if (DOM.lotoPlayersList.children[idx] !== entry.row) {
      DOM.lotoPlayersList.insertBefore(entry.row, DOM.lotoPlayersList.children[idx] || null);
    }
  });
}

// sheetId -> { card, ownerEl }: the 16 cards are built once, then only relabelled
const lotoGalleryCards = new Map();

function renderLotoPickerGallery() {
  // The picker is hidden during a match; renderAllLotoUI refreshes it when the match ends
  if (!DOM.lotoSheetsGallery || state.gameStatus === 'playing') return;
  const me = getMyLotoPlayer();
  const myIds = new Set(me?.sheetIds || []);
  const maxSheets = state.room?.maxSheets || 2;

  if (DOM.mySelectedSheetsBadge) {
    DOM.mySelectedSheetsBadge.textContent = `Đã chọn: ${myIds.size}/${maxSheets} tờ`;
  }

  // Map sheetId -> owner
  const ownerMap = new Map();
  state.loto.players.forEach(p => {
    (p.sheetIds || []).forEach(sId => ownerMap.set(sId, p));
  });

  LOTO_SHEETS.forEach(sheet => {
    const owner = ownerMap.get(sheet.id);
    const isMine = myIds.has(sheet.id);
    const takenByOther = owner && !isMine;

    let entry = lotoGalleryCards.get(sheet.id);
    if (!entry) {
      const card = document.createElement('div');
      card.innerHTML = `
        <div class="sheet-thumb-img-wrap">
          <img src="${sheet.image}" alt="${escapeHtml(sheet.name)}" loading="lazy">
        </div>
        <div class="sheet-thumb-footer">
          <span class="sheet-thumb-name">${escapeHtml(sheet.name)}</span>
          <span class="sheet-thumb-owner"></span>
        </div>
      `;
      card.onclick = () => toggleSelectLotoSheet(sheet.id);
      entry = { card, ownerEl: card.querySelector('.sheet-thumb-owner') };
      lotoGalleryCards.set(sheet.id, entry);
      DOM.lotoSheetsGallery.appendChild(card);
    }

    const className = `sheet-thumb-card ${isMine ? 'selected-mine' : ''} ${takenByOther ? 'taken-other' : ''}`;
    const label = isMine ? '✅ Vé của bạn' : (takenByOther ? `🔒 ${owner.name}` : '🟢 Còn trống - Chọn');
    if (entry.card.className !== className) entry.card.className = className;
    if (entry.ownerEl.textContent !== label) entry.ownerEl.textContent = label;
  });
}

// Built ticket DOM: rebuilt only when my sheets change
const lotoTicketView = { key: null, cells: [] }; // cells: [{ num, rowKey, btn, look }]

/**
 * Render Authentic Tân Tân Lô Tô Paper Image(s) (`/assets/loto/*.jpg`)
 * with 3-block calibrated interactive 3x9 overlays so players click right on the real paper numbers!
 */
function renderLotoActiveTickets() {
  if (!DOM.lotoTicketsDisplayWrap) return;
  const mySheetIds = getMyLotoPlayer()?.sheetIds || [];
  const key = mySheetIds.join('|');
  if (lotoTicketView.key !== key) {
    lotoTicketView.key = key;
    lotoTicketView.cells = [];
    buildLotoTickets(mySheetIds);
  }
  updateLotoTicketCells(mySheetIds);
}

/** Touch only the cells whose look changed since the last call. */
function updateLotoTicketCells(mySheetIds) {
  const winningRows = new Set(
    lotoTracker.winningRows(mySheetIds).filter(isLotoRowMarked).map(r => `${r.sheetId}:${r.rowIndex}`)
  );
  const isPlaying = state.gameStatus === 'playing';

  lotoTicketView.cells.forEach(cell => {
    let look = '';
    if (state.loto.markedNumbers.has(cell.num)) {
      look = winningRows.has(cell.rowKey) ? 'winning' : 'marked';
    } else if (isPlaying && state.loto.drawnSet.has(cell.num)) {
      // Subtle dashed ring hinting that this number was already called!
      look = 'drawn';
    }
    if (look === cell.look) return;

    const hasChip = look === 'marked' || look === 'winning';
    const hadChip = cell.look === 'marked' || cell.look === 'winning';
    if (hasChip !== hadChip) {
      cell.btn.innerHTML = hasChip ? `<span class="loto-token-chip">${cell.num}</span>` : '';
    }
    cell.btn.classList.toggle('winning-row-cell', look === 'winning');
    cell.btn.classList.toggle('drawn-unmarked', look === 'drawn');
    cell.look = look;
  });
}

function buildLotoTickets(mySheetIds) {
  if (DOM.myActiveTicketTabs) {
    DOM.myActiveTicketTabs.innerHTML = mySheetIds
      .map(id => {
        const s = getSheetById(id);
        return `<span class="ticket-tab-chip active" style="border-color:${s.hex};">🎟️ ${escapeHtml(s.name)}</span>`;
      })
      .join('');
  }

  if (mySheetIds.length === 0) {
    DOM.lotoTicketsDisplayWrap.innerHTML = `
      <div style="text-align:center; padding: 32px; color:#64748b;">
        Hãy chọn ít nhất 1 tờ vé Lô Tô ở danh sách phía trên!
      </div>
    `;
    return;
  }

  DOM.lotoTicketsDisplayWrap.innerHTML = '';

  mySheetIds.forEach(sheetId => {
    const sheet = getSheetById(sheetId);

    const container = document.createElement('div');
    container.className = 'authentic-loto-sheet';
    container.style.borderColor = sheet.hex;

    const img = document.createElement('img');
    img.className = 'loto-paper-img';
    img.src = sheet.image;
    img.alt = sheet.name;
    container.appendChild(img);

    // Overlay the 3 blocks (each block = 3 rows x 9 cols) accurately onto the scanned paper image
    LOTO_IMAGE_BLOCKS.forEach((blockCoords, blockIdx) => {
      const blockEl = document.createElement('div');
      blockEl.className = 'loto-block-overlay';
      blockEl.style.top = `${blockCoords.top}%`;
      blockEl.style.height = `${blockCoords.height}%`;
      blockEl.style.left = `${blockCoords.left}%`;
      blockEl.style.width = `${blockCoords.width}%`;

      for (let r = 0; r < 3; r++) {
        const globalRow = blockIdx * 3 + r;
        const rowArr = sheet.grid[globalRow];

        for (let c = 0; c < 9; c++) {
          const num = rowArr[c];
          const cellBtn = document.createElement('button');
          cellBtn.type = 'button';
          cellBtn.className = 'loto-cell-hotspot';

          if (num > 0) {
            cellBtn.classList.add('has-number');
            cellBtn.title = `Số ${num}`;
            cellBtn.onclick = () => handleLotoCellClick(num);
            lotoTicketView.cells.push({ num, rowKey: `${sheetId}:${globalRow}`, btn: cellBtn, look: '' });
          }

          blockEl.appendChild(cellBtn);
        }
      }

      container.appendChild(blockEl);
    });

    DOM.lotoTicketsDisplayWrap.appendChild(container);
  });
}

function handleLotoCellClick(num) {
  if (state.gameStatus !== 'playing') {
    showToast(`🎟️ Số ${num} trên vé của bạn. Hãy chờ chủ phòng bắt đầu quay số!`);
    return;
  }

  if (!state.loto.drawnSet.has(num)) {
    sound.playPass();
    showToast(`⚠️ Số ${num} chưa được lồng cầu gọi ra!`);
    return;
  }

  if (isLotoTicketOnly()) return; // already marked automatically

  sound.dealCard();
  if (state.loto.markedNumbers.has(num)) {
    state.loto.markedNumbers.delete(num);
  } else {
    state.loto.markedNumbers.add(num);
  }

  renderLotoActiveTickets();
  evaluateMyLotoProgress();
}

/* ============================================================================
   GAME 1: TIẾN LÊN MIỀN NAM (CHẶT HEO) TABLE & ENGINE
   ============================================================================ */

function getAbsoluteSeatIndex(pos) {
  const max = state.room?.maxPlayers || 4;
  const mySeat = (state.mySeatIndex >= 0) ? state.mySeatIndex : 0;

  if (max === 2) {
    if (pos === 'bottom') return mySeat;
    if (pos === 'top') return (mySeat + 1) % 2;
    return -1;
  }
  if (max === 3) {
    if (pos === 'bottom') return mySeat;
    if (pos === 'right') return (mySeat + 1) % 3;
    if (pos === 'left') return (mySeat + 2) % 3;
    return -1;
  }
  if (pos === 'bottom') return mySeat;
  if (pos === 'right') return (mySeat + 1) % 4;
  if (pos === 'top') return (mySeat + 2) % 4;
  if (pos === 'left') return (mySeat + 3) % 4;
  return -1;
}

function getSeatDomId(absoluteIdx) {
  const max = state.room?.maxPlayers || 4;
  const mySeat = (state.mySeatIndex >= 0) ? state.mySeatIndex : 0;
  if (absoluteIdx === mySeat) return 'seat-bottom';
  if (max === 2) return 'seat-top';
  if (max === 3) {
    const diff = (absoluteIdx - mySeat + 3) % 3;
    return diff === 1 ? 'seat-right' : 'seat-left';
  }
  const diff = (absoluteIdx - mySeat + 4) % 4;
  if (diff === 1) return 'seat-right';
  if (diff === 2) return 'seat-top';
  if (diff === 3) return 'seat-left';
  return 'seat-bottom';
}

function renderTableSeats() {
  if (!state.room || state.room.gameType === 'loto') return;
  const maxPlayers = state.room.maxPlayers || 4;

  DOM.gameScreen?.classList.toggle('is-host-user', state.isHost);
  updateTienLenTopBar();

  const seatRight = document.getElementById('seat-right');
  const seatTop = document.getElementById('seat-top');
  const seatLeft = document.getElementById('seat-left');

  if (maxPlayers === 2) {
    if (seatRight) seatRight.style.display = 'none';
    if (seatLeft) seatLeft.style.display = 'none';
    if (seatTop) seatTop.style.display = '';
  } else if (maxPlayers === 3) {
    if (seatTop) seatTop.style.display = 'none';
    if (seatRight) seatRight.style.display = '';
    if (seatLeft) seatLeft.style.display = '';
  } else {
    if (seatRight) seatRight.style.display = '';
    if (seatTop) seatTop.style.display = '';
    if (seatLeft) seatLeft.style.display = '';
  }

  ['right', 'top', 'left'].forEach(pos => {
    const seatEl = document.getElementById(`seat-${pos}`);
    if (!seatEl || seatEl.style.display === 'none') return;

    const idx = getAbsoluteSeatIndex(pos);
    if (idx < 0) return;

    const player = state.seats[idx];
    if (!player) {
      const isSpec = state.isSpectator;
      seatEl.className = `seat seat-${pos}`;
      seatEl.innerHTML = `
        <div class="player-box clickable-seat">
          <div class="seat-empty-btn" title="${isSpec ? 'Bấm để ngồi vào ghế này' : 'Bấm để đổi ghế hoặc thêm Bot'}">
            ${isSpec ? '🪑' : '➕'}
          </div>
          <span class="seat-empty-label" style="font-size: 0.72rem; color: #86efac; margin-top: 3px; font-weight: 700; text-shadow: 0 1px 2px rgba(0,0,0,0.8);">
            ${isSpec ? 'Vào ghế' : 'Ghế trống'}
          </span>
        </div>
      `;
      const box = seatEl.querySelector('.player-box');
      if (box) {
        box.onclick = () => {
          sound.playClick();
          handleEmptySeatClick(idx);
        };
      }
      return;
    }

    const isTurn = state.gameStatus === 'playing' && state.turnIndex === idx;
    seatEl.className = `seat seat-${pos} ${isTurn ? 'active-turn' : ''}`;

    const isPlayerHost = (player.isHost || player.id === state.room?.hostId);
    const hasPassed = state.passedSeats && state.passedSeats.has(idx);
    const cardCount = player.cardCount !== undefined ? player.cardCount : 13;
    const isReady = (state.gameStatus === 'waiting' && !isPlayerHost && (player.isReady || player.isBot));

    const cardBackHtml = `
      <div class="card-count-back" style="${state.gameStatus === 'playing' ? '' : 'display:none;'}">
        <div class="card-count-badge">${cardCount}</div>
      </div>
    `;

    const avatarAndPillHtml = `
      <div class="avatar-and-pill">
        <div class="avatar-wrapper ${isTurn ? 'active-turn-ring' : ''}">
          <span class="seat-avatar">${player.avatar || '🤠'}</span>
          ${isPlayerHost ? '<span class="seat-badge-crown">👑</span>' : ''}
          ${isReady ? '<span class="seat-badge-ready">✅ Sẵn sàng</span>' : ''}
          ${hasPassed ? '<div class="seat-pass-overlay"><span>✋</span></div>' : ''}
          <div class="turn-timer-badge" id="timer-badge-${idx}" style="${isTurn ? 'display:flex;' : 'display:none;'}">${state.timeLeft || 20}</div>
          <div class="action-bubble" id="bubble-${idx}" style="display: none;"></div>
        </div>
        <div class="player-info-pill">
          <span class="seat-name">${hasPassed ? 'Thôi' : escapeHtml(player.name)}</span>
          <span class="seat-coins">${formatScore(player.roomScore || 0)}</span>
        </div>
      </div>
    `;

    seatEl.innerHTML = pos === 'right'
      ? `<div class="opponent-seat-content pos-right">${cardBackHtml}${avatarAndPillHtml}</div>`
      : `<div class="opponent-seat-content pos-${pos}">${avatarAndPillHtml}${cardBackHtml}</div>`;

    if (state.isHost) {
      const box = seatEl.querySelector('.opponent-seat-content');
      if (box) {
        box.onclick = () => {
          sound.playClick();
          openTransferHostModal(idx);
        };
      }
    }
  });

  // Bottom seat (Me)
  const mySeatEl = document.getElementById('seat-bottom');
  if (mySeatEl) {
    const myAbsIdx = (state.mySeatIndex >= 0) ? state.mySeatIndex : 0;
    const isMyTurn = (state.gameStatus === 'playing' && state.turnIndex === myAbsIdx && !state.isSpectator);
    mySeatEl.classList.toggle('active-turn', isMyTurn);

    const myHasPassed = state.passedSeats && state.passedSeats.has(myAbsIdx);
    const bottomPlayer = (!state.isSpectator) ? state.seats[myAbsIdx] : state.seats[0];

    const bottomPlayerBox = document.getElementById('bottomPlayerBox');
    const bottomEmptySeatBox = DOM.bottomEmptySeatBox;

    if (state.isSpectator && !bottomPlayer) {
      if (bottomPlayerBox) bottomPlayerBox.style.display = 'none';
      if (bottomEmptySeatBox) {
        bottomEmptySeatBox.style.display = 'flex';
        bottomEmptySeatBox.onclick = () => takeSeatAsSpectator(0);
      }
    } else {
      if (bottomEmptySeatBox) bottomEmptySeatBox.style.display = 'none';
      if (bottomPlayerBox) bottomPlayerBox.style.display = bottomPlayer ? 'flex' : 'none';
    }

    if (bottomPlayer) {
      const bottomAvatarEl = document.getElementById('bottomSeatAvatar');
      if (bottomAvatarEl) bottomAvatarEl.textContent = bottomPlayer.avatar || '😎';
      const bottomNameEl = document.getElementById('bottomSeatName');
      if (bottomNameEl) bottomNameEl.textContent = myHasPassed ? 'Thôi' : bottomPlayer.name;
      const bottomCoinsEl = document.getElementById('bottomSeatCoins');
      if (bottomCoinsEl) bottomCoinsEl.innerHTML = formatScore(bottomPlayer.roomScore || 0);
      const crownEl = document.getElementById('bottomHostCrown');
      if (crownEl) crownEl.style.display = (bottomPlayer.isHost || bottomPlayer.id === state.room?.hostId) ? 'block' : 'none';
      if (DOM.bottomReadyBadge) {
        const isMySeatHost = (bottomPlayer.isHost || state.isHost);
        const amIReady = (state.gameStatus === 'waiting' && !isMySeatHost && !state.isSpectator && (state.isReady || bottomPlayer.isReady));
        DOM.bottomReadyBadge.style.display = amIReady ? 'inline-block' : 'none';
      }
    }

    const myTurnBadge = document.getElementById('myTurnTimerBadge');
    if (myTurnBadge) {
      myTurnBadge.style.display = isMyTurn ? 'flex' : 'none';
      if (isMyTurn) myTurnBadge.textContent = state.timeLeft || 20;
    }
  }
}

function updateGameControls() {
  if (!state.room || state.room.gameType === 'loto') return;

  if (state.isSpectator) {
    if (DOM.spectatorHUD) DOM.spectatorHUD.style.display = 'flex';
    if (DOM.spectatorBadge) DOM.spectatorBadge.style.display = 'inline-block';
    if (DOM.playerActionButtons) DOM.playerActionButtons.style.display = 'none';
    if (DOM.myHandContainer) DOM.myHandContainer.style.display = 'none';
    if (DOM.tableCenterWaitingActions) DOM.tableCenterWaitingActions.style.display = 'none';
    const hasOpenSlot = state.seats.slice(0, state.room.maxPlayers || 4).some(s => !s);
    if (DOM.btnSpectatorTakeSeat) DOM.btnSpectatorTakeSeat.style.display = hasOpenSlot ? 'inline-flex' : 'none';
    return;
  }

  if (DOM.spectatorHUD) DOM.spectatorHUD.style.display = 'none';
  if (DOM.spectatorBadge) DOM.spectatorBadge.style.display = 'none';

  if (state.gameStatus === 'waiting' || state.gameStatus === 'finished') {
    if (DOM.tableCenterWaitingActions) DOM.tableCenterWaitingActions.style.display = 'flex';
    if (DOM.playerActionButtons) DOM.playerActionButtons.style.display = 'none';
    if (DOM.myHandContainer) DOM.myHandContainer.style.display = 'none';

    if (state.isHost) {
      if (DOM.btnReadyToggle) DOM.btnReadyToggle.style.display = 'none';
      const sittingPlayers = state.seats.filter(Boolean);
      const otherHumans = state.seats.filter((s, idx) => s && !s.isBot && idx !== state.mySeatIndex);
      const allReady = otherHumans.length > 0 ? otherHumans.every(p => p.isReady) : true;

      if (DOM.btnStartGame) {
        DOM.btnStartGame.style.display = 'inline-flex';
        if (sittingPlayers.length < 2) {
          DOM.btnStartGame.disabled = true;
          DOM.btnStartGame.textContent = '⏳ Cần ít nhất 2 người';
        } else if (!allReady) {
          DOM.btnStartGame.disabled = true;
          DOM.btnStartGame.textContent = '⏳ Chờ sẵn sàng...';
        } else {
          DOM.btnStartGame.disabled = false;
          DOM.btnStartGame.textContent = '🚀 Bắt đầu ván';
        }
      }
      const hasEmpty = state.seats.slice(0, state.room.maxPlayers || 4).some((s, idx) => !s && idx !== state.mySeatIndex);
      if (DOM.btnAddBotBtn) DOM.btnAddBotBtn.style.display = (hasEmpty && state.room.allowBots !== false) ? 'inline-flex' : 'none';
    } else {
      if (DOM.btnStartGame) DOM.btnStartGame.style.display = 'none';
      if (DOM.btnAddBotBtn) DOM.btnAddBotBtn.style.display = 'none';
      if (DOM.btnReadyToggle) {
        DOM.btnReadyToggle.style.display = state.isReady ? 'none' : 'inline-flex';
      }
    }
  } else {
    if (DOM.tableCenterWaitingActions) DOM.tableCenterWaitingActions.style.display = 'none';
    if (DOM.playerActionButtons) DOM.playerActionButtons.style.display = 'flex';
    if (DOM.myHandContainer) DOM.myHandContainer.style.display = 'flex';
  }

  if (DOM.menuItemHostSettings) {
    DOM.menuItemHostSettings.style.display = (state.isHost && state.gameStatus !== 'playing') ? 'flex' : 'none';
  }
  if (DOM.menuItemHostAdjustScores) {
    DOM.menuItemHostAdjustScores.style.display = state.isHost ? 'flex' : 'none';
  }

  const myIdx = (state.mySeatIndex >= 0) ? state.mySeatIndex : 0;
  const isMyTurn = (state.gameStatus === 'playing' && state.turnIndex === myIdx && !state.isSpectator);
  if (DOM.btnPassTurn) DOM.btnPassTurn.disabled = !isMyTurn || !state.activeTrick;

  validateSelectedCards();
}

function validateSelectedCards() {
  if (!DOM.btnPlayCards) return;
  const selectedList = state.hand.filter(c => state.selectedCards.has(c.id));
  if (DOM.selectedCount) DOM.selectedCount.textContent = String(selectedList.length);

  const myIdx = (state.mySeatIndex >= 0) ? state.mySeatIndex : 0;
  if (state.gameStatus !== 'playing' || state.turnIndex !== myIdx || state.isSpectator || selectedList.length === 0) {
    DOM.btnPlayCards.disabled = true;
    return;
  }

  const combo = identifyCombination(selectedList);
  if (!combo.isValid) {
    DOM.btnPlayCards.disabled = true;
    return;
  }

  if (state.isFirstTrickOfGame && !state.activeTrick) {
    // Only enforce 3♠ if player actually holds 3♠
    const iHold3S = state.hand.some(c => c.rank === 3 && c.suit === 0);
    if (iHold3S && !selectedList.some(c => c.rank === 3 && c.suit === 0)) {
      DOM.btnPlayCards.disabled = true;
      return;
    }
  }

  const beatResult = canBeat(combo, state.activeTrick);
  DOM.btnPlayCards.disabled = !beatResult.canBeat;
}

function renderHand() {
  if (!DOM.myHandContainer) return;
  DOM.myHandContainer.innerHTML = '';
  state.hand = sortCards(state.hand, state.sortModeSuit);

  const cardCount = state.hand.length;
  const w = window.innerWidth;
  if (w <= 480 && cardCount > 1) {
    const cardW = w <= 380 ? 34 : 40;
    const targetWidth = Math.max(180, w - 104);
    const step = Math.min(cardW - 9, Math.max(10, (targetWidth - cardW) / (cardCount - 1)));
    DOM.myHandContainer.style.setProperty('--dynamic-overlap', `${-(cardW - step).toFixed(1)}px`);
  } else {
    DOM.myHandContainer.style.removeProperty('--dynamic-overlap');
  }

  state.hand.forEach((card, idx) => {
    const cardEl = document.createElement('div');
    cardEl.className = `playing-card ${card.color} ${state.selectedCards.has(card.id) ? 'selected' : ''}`;
    cardEl.style.zIndex = idx + 10;
    cardEl.innerHTML = renderCardHTML(card);
    cardEl.addEventListener('click', () => {
      sound.dealCard();
      if (state.selectedCards.has(card.id)) {
        state.selectedCards.delete(card.id);
        cardEl.classList.remove('selected');
      } else {
        state.selectedCards.add(card.id);
        cardEl.classList.add('selected');
      }
      validateSelectedCards();
    });
    DOM.myHandContainer.appendChild(cardEl);
  });

  validateSelectedCards();
}

function addBotToSeat(idx) {
  if (!state.isHost) return;
  const names = ['Thành Chặt Heo', 'Hoàng Xì Tố', 'Dũng Bát Giới', 'Bình Thần Bài'];
  const avatars = ['🐯', '🥷', '🦁', '🐼'];
  const bot = {
    id: `bot_${Date.now()}_${idx}`,
    name: names[idx % names.length],
    avatar: avatars[idx % avatars.length],
    roomScore: 0,
    isBot: true,
    isReady: true,
    isHost: false,
    cardCount: 0
  };
  state.seats[idx] = bot;
  realtime.broadcast({
    type: 'PLAYER_TOOK_SLOT',
    seatIndex: idx,
    player: bot
  });
  publishHostLobbySummary();
  renderTableSeats();
  updateGameControls();
  sound.playClick();
}

function handleEmptySeatClick(targetSeatIndex) {
  if (state.isSpectator) {
    takeSeatAsSpectator(targetSeatIndex);
    return;
  }
  const currentSeat = (state.mySeatIndex >= 0) ? state.mySeatIndex : 0;
  if (currentSeat === targetSeatIndex) return;
  state.selectedEmptySeatIndex = targetSeatIndex;

  if (DOM.emptySeatModal) {
    if (DOM.emptySeatModalTargetText) DOM.emptySeatModalTargetText.textContent = `Ghế số ${targetSeatIndex + 1}`;
    if (DOM.btnAddBotThisSeat) {
      DOM.btnAddBotThisSeat.style.display = (state.isHost && state.gameStatus !== 'playing' && state.room?.allowBots !== false)
        ? 'inline-flex'
        : 'none';
    }
    DOM.emptySeatModal.classList.add('open');
  }
}

function switchPlayerSeat(oldSeatIndex, newSeatIndex) {
  if (oldSeatIndex === newSeatIndex || state.seats[newSeatIndex]) return;
  const movingPlayer = state.seats[oldSeatIndex];
  if (!movingPlayer) return;

  state.seats[oldSeatIndex] = null;
  state.seats[newSeatIndex] = movingPlayer;
  state.mySeatIndex = newSeatIndex;

  if (state.gameStatus === 'playing') {
    if (state.turnIndex === oldSeatIndex) state.turnIndex = newSeatIndex;
    if (state.passedSeats.has(oldSeatIndex)) {
      state.passedSeats.delete(oldSeatIndex);
      state.passedSeats.add(newSeatIndex);
    }
  }

  realtime.broadcast({
    type: 'PLAYER_SWITCHED_SEAT',
    playerId: state.user.id,
    playerName: state.user.name,
    oldSeatIndex,
    newSeatIndex,
    turnIndex: state.turnIndex,
    passedSeats: Array.from(state.passedSeats)
  });

  renderTableSeats();
  updateGameControls();
}

function takeSeatAsSpectator(idx) {
  if (state.gameStatus === 'playing' || state.seats[idx]) {
    showToast('⚠️ Hãy chờ kết thúc ván hiện tại để ngồi vào ghế trống!');
    return;
  }
  state.isSpectator = false;
  state.mySeatIndex = idx;
  const mePlayer = {
    id: state.user.id,
    name: state.user.name,
    avatar: state.user.avatar,
    roomScore: 0,
    isBot: false,
    isReady: false,
    isHost: state.isHost,
    cardCount: 0
  };
  state.seats[idx] = mePlayer;
  realtime.broadcast({
    type: 'PLAYER_TOOK_SLOT',
    seatIndex: idx,
    player: mePlayer
  });
  renderTableSeats();
  updateGameControls();
}

function requestStartGame() {
  if (!state.isHost) return;
  const activeCount = state.seats.filter(Boolean).length;
  if (activeCount < 2) {
    showToast('⚠️ Cần ít nhất 2 người chơi (hoặc bấm "+ Thêm Bot") để bắt đầu!');
    return;
  }
  const unready = state.seats.filter((s, idx) => s && !s.isBot && idx !== state.mySeatIndex && !s.isReady);
  if (unready.length > 0) {
    showToast(`⚠️ Chờ người chơi sẵn sàng: ${unready.map(p => p.name).join(', ')}`);
    return;
  }

  realtime.broadcast({ type: 'START_SHUFFLE' });
  runShuffleAndDeal();
}

function runShuffleAndDeal() {
  DOM.scoreboardModal?.classList.remove('open');
  if (DOM.tableCenterWaitingActions) DOM.tableCenterWaitingActions.style.display = 'none';
  if (DOM.shuffleOverlay) DOM.shuffleOverlay.style.display = 'flex';
  if (DOM.shuffleStatusText) DOM.shuffleStatusText.textContent = '🔀 Đang xáo bài...';
  if (DOM.centerTrickLabel) DOM.centerTrickLabel.style.display = 'none';
  if (DOM.trickPile) DOM.trickPile.innerHTML = '';
  sound.playShuffle();

  setTimeout(() => {
    if (DOM.shuffleStatusText) DOM.shuffleStatusText.textContent = '🃏 Đang chia bài...';
    sound.dealCard();
    setTimeout(() => {
      if (DOM.shuffleOverlay) DOM.shuffleOverlay.style.display = 'none';
      if (state.isHost) startNewGame();
    }, 700);
  }, 1100);
}

function startNewGame() {
  sound.playWin();
  state.gameStatus = 'playing';
  state.winners = [];
  state.passedSeats.clear();
  state.activeTrick = null;
  publishHostLobbySummary();

  const deck = shuffleDeck(createDeck());
  const maxPlayers = state.room?.maxPlayers || 4;
  const hands = [[], [], [], []];
  let cardIdx = 0;
  for (let round = 0; round < 13; round++) {
    for (let s = 0; s < maxPlayers; s++) {
      if (state.seats[s]) hands[s].push(deck[cardIdx++]);
    }
  }

  const myIdx = (state.mySeatIndex >= 0) ? state.mySeatIndex : 0;
  state.hand = hands[myIdx] || [];
  state.botHands = hands;
  state.selectedCards.clear();
  state.seats.forEach((seat, idx) => {
    if (seat && hands[idx]) seat.cardCount = hands[idx].length;
  });

  let startingTurn = -1;
  let startingReason = '';

  if (state.lastWinnerId) {
    const prevSeat = state.seats.findIndex(s => s && s.id === state.lastWinnerId);
    if (prevSeat !== -1) {
      startingTurn = prevSeat;
      startingReason = `👑 ${state.seats[startingTurn].name} thắng ván trước được đánh trước!`;
    }
  }

  if (startingTurn === -1) {
    for (let s = 0; s < maxPlayers; s++) {
      if (state.seats[s] && hands[s].some(c => c.rank === 3 && c.suit === 0)) {
        startingTurn = s;
        startingReason = `♠️ ${state.seats[s].name} cầm 3 Bích được đánh trước!`;
        break;
      }
    }
  }

  if (startingTurn === -1) {
    let minCard = null;
    let minSeat = 0;
    for (let s = 0; s < maxPlayers; s++) {
      if (state.seats[s]) {
        hands[s].forEach(c => {
          if (!minCard || c.isSmallerThan(minCard)) {
            minCard = c;
            minSeat = s;
          }
        });
      }
    }
    startingTurn = minSeat;
    startingReason = `♠️ ${state.seats[startingTurn]?.name} cầm lá nhỏ nhất (${minCard?.name}) đánh trước!`;
  }

  state.turnIndex = startingTurn;
  state.isFirstTrickOfGame = !state.lastWinnerId;

  realtime.broadcast({
    type: 'DEAL_HANDS',
    hands: hands.map(h => h.map(c => ({ rank: c.rank, suit: c.suit }))),
    startingTurn,
    startingReason,
    isFirstTrickOfGame: state.isFirstTrickOfGame
  });

  // Check Tới Trắng
  for (let s = 0; s < maxPlayers; s++) {
    if (state.seats[s] && hands[s]) {
      const iw = checkInstantWin(hands[s]);
      if (iw.isInstantWin) {
        sound.playFanfare();
        showActionBubble(s, `👑 TỚI TRẮNG: ${iw.name}!`, 'chop');
        setTimeout(() => settleMatch(s, true, iw.name), 1300);
        return;
      }
    }
  }

  renderHand();
  renderTableSeats();
  updateGameControls();
  startTurnTimer();
  showToast(startingReason);

  if (state.seats[startingTurn]?.isBot) {
    scheduleBotTurn(startingTurn, state.botHands[startingTurn]);
  }
}

function handlePlayCards() {
  const selectedList = state.hand.filter(c => state.selectedCards.has(c.id));
  const combo = identifyCombination(selectedList);
  if (!combo.isValid) return;
  const beat = canBeat(combo, state.activeTrick);
  if (!beat.canBeat) return;

  const myIdx = (state.mySeatIndex >= 0) ? state.mySeatIndex : 0;
  executePlay(myIdx, selectedList, combo, beat.isChop, true);

  state.hand = state.hand.filter(c => !state.selectedCards.has(c.id));
  state.selectedCards.clear();
  if (state.seats[myIdx]) state.seats[myIdx].cardCount = state.hand.length;

  renderHand();
  renderTableSeats();

  if (state.hand.length === 0) {
    handlePlayerFinished(myIdx);
    return;
  }
  advanceTurn();
}

function executePlay(seatIndex, cards, combo, isChop, shouldBroadcast = true) {
  sound.playCard();
  if (isChop && state.activeTrick) {
    sound.playChop();
    showActionBubble(seatIndex, '💥 CHẶT HEO!', 'chop');
    const bet = state.room?.bet || 1;
    const chopAmount = getChopAmount(state.activeTrick, bet);
    if (state.seats[seatIndex] && state.seats[state.activeTrick.playerIndex]) {
      state.seats[seatIndex].roomScore = (state.seats[seatIndex].roomScore || 0) + chopAmount;
      state.seats[state.activeTrick.playerIndex].roomScore = (state.seats[state.activeTrick.playerIndex].roomScore || 0) - chopAmount;
    }
  }

  state.activeTrick = { ...combo, cards, playerIndex: seatIndex };
  state.isFirstTrickOfGame = false;
  renderTrickPile(cards, combo.name, state.seats[seatIndex]?.name || 'Người chơi');

  if (shouldBroadcast) {
    realtime.broadcast({
      type: 'PLAY_CARDS',
      seatIndex,
      cards: cards.map(c => ({ rank: c.rank, suit: c.suit })),
      comboName: combo.name,
      isChop
    });
  }
}

function renderTrickPile(cards, comboName, playerName) {
  if (!DOM.trickPile) return;
  DOM.trickPile.innerHTML = '';
  if (DOM.centerTrickLabel) {
    DOM.centerTrickLabel.style.display = 'block';
    DOM.centerTrickLabel.textContent = `${playerName}: ${comboName}`;
  }
  cards.forEach((card, i) => {
    const cardEl = document.createElement('div');
    const rot = (i - (cards.length - 1) / 2) * 6;
    cardEl.className = `playing-card ${card.color}`;
    cardEl.style.setProperty('--rot', `${rot}deg`);
    cardEl.innerHTML = renderCardHTML(card);
    DOM.trickPile.appendChild(cardEl);
  });
}

function handlePassTurn(seatIndex = state.mySeatIndex, shouldBroadcast = true) {
  sound.playPass();
  state.passedSeats.add(seatIndex);
  showActionBubble(seatIndex, 'Bỏ lượt');
  if (shouldBroadcast) {
    realtime.broadcast({ type: 'PASS_TURN', seatIndex });
  }
  advanceTurn();
}

function advanceTurn() {
  clearInterval(state.turnTimerInterval);
  const activeCount = state.seats.filter((s, idx) => s && !state.passedSeats.has(idx) && s.cardCount > 0).length;

  if (activeCount <= 1) {
    const leaderSeat = state.activeTrick ? state.activeTrick.playerIndex : state.turnIndex;
    state.activeTrick = null;
    state.passedSeats.clear();
    state.turnIndex = leaderSeat;
    if (DOM.centerTrickLabel) {
      DOM.centerTrickLabel.textContent = `Vòng mới: ${state.seats[leaderSeat]?.name || 'Người chơi'} ra bài tự do`;
    }
    renderTableSeats();
    updateGameControls();
    startTurnTimer();
    if (state.isHost && state.seats[leaderSeat]?.isBot) {
      scheduleBotTurn(leaderSeat, state.botHands[leaderSeat]);
    }
    return;
  }

  const max = state.room?.maxPlayers || 4;
  let next = (state.turnIndex + 1) % max;
  let loops = 0;
  while ((!state.seats[next] || state.passedSeats.has(next) || state.seats[next].cardCount <= 0) && loops < 8) {
    next = (next + 1) % max;
    loops++;
  }

  state.turnIndex = next;
  renderTableSeats();
  updateGameControls();
  startTurnTimer();

  if (state.isHost && state.seats[next]?.isBot) {
    scheduleBotTurn(next, state.botHands[next]);
  }
}

function scheduleBotTurn(seatIndex, botHand) {
  if (!state.isHost) return;
  const delay = 1100 + Math.random() * 700;
  setTimeout(() => {
    if (state.gameStatus !== 'playing' || state.turnIndex !== seatIndex) return;
    const cardsToPlay = botDecidePlay(botHand || [], state.activeTrick, state.isFirstTrickOfGame);
    if (cardsToPlay && cardsToPlay.length > 0) {
      const combo = identifyCombination(cardsToPlay);
      const beat = canBeat(combo, state.activeTrick);
      executePlay(seatIndex, cardsToPlay, combo, beat.isChop, true);
      const playedIds = new Set(cardsToPlay.map(c => c.id));
      state.botHands[seatIndex] = (botHand || []).filter(c => !playedIds.has(c.id));
      if (state.seats[seatIndex]) state.seats[seatIndex].cardCount = state.botHands[seatIndex].length;
      renderTableSeats();
      if (state.seats[seatIndex]?.cardCount === 0) {
        handlePlayerFinished(seatIndex);
        return;
      }
      advanceTurn();
    } else {
      handlePassTurn(seatIndex, true);
    }
  }, delay);
}

function handlePlayerFinished(winnerSeat) {
  sound.playWin();
  showActionBubble(winnerSeat, '🏆 VỀ NHẤT!', 'chop');
  if (state.isHost) {
    setTimeout(() => settleMatch(winnerSeat), 900);
  } else {
    realtime.broadcast({
      type: 'PLAYER_FINISHED_HAND',
      winnerSeat
    });
  }
}

function settleMatch(winnerSeat, isInstantWin = false, instantWinReason = '') {
  if (!state.isHost) return;
  clearInterval(state.turnTimerInterval);
  state.gameStatus = 'finished';

  const bet = state.room?.bet || 1;
  const activePlayers = state.seats.filter(Boolean);
  const totalActive = activePlayers.length;
  const results = [];

  const losers = [];
  state.seats.forEach((seat, idx) => {
    if (!seat || idx === winnerSeat) return;
    const remaining = idx === state.mySeatIndex ? state.hand : (state.botHands?.[idx] || []);
    losers.push({
      seat,
      seatIndex: idx,
      cardsCount: seat.cardCount || remaining.length || 1,
      remaining
    });
  });
  losers.sort((a, b) => a.cardsCount - b.cardsCount);

  const winnerResult = {
    seatIndex: winnerSeat,
    name: state.seats[winnerSeat]?.name || 'Người thắng',
    rankName: isInstantWin ? `Tới Trắng (${instantWinReason})` : 'Nhất',
    rankClass: 'rank-1',
    metricText: '0 lá',
    deltaCoins: 0,
    totalRoomScore: 0,
    details: isInstantWin ? [instantWinReason] : []
  };

  let totalWinnerGain = 0;

  if (isInstantWin) {
    const mult = totalActive === 2 ? 1 : 2;
    const penalty = mult * bet;
    losers.forEach(loser => {
      loser.seat.roomScore = (loser.seat.roomScore || 0) - penalty;
      totalWinnerGain += penalty;
      results.push({
        name: loser.seat.name,
        rankName: 'Thua (Tới trắng)',
        rankClass: 'rank-4',
        metricText: `${loser.cardsCount} lá`,
        deltaCoins: -penalty,
        totalRoomScore: loser.seat.roomScore,
        details: []
      });
    });
  } else {
    losers.forEach((loser, i) => {
      const isCong = loser.cardsCount === 13;
      const thui = calculateThuiPenalty(loser.remaining, bet);
      let baseDelta = -bet;
      let rankLabel = 'Nhì';
      let rClass = 'rank-2';

      if (totalActive === 2) {
        baseDelta = -(isCong ? 2 : 1) * bet;
        rankLabel = isCong ? 'Cóng' : 'Nhì';
        rClass = 'rank-4';
      } else if (totalActive === 3) {
        if (i === 0) { baseDelta = -1 * bet; rankLabel = 'Nhì'; rClass = 'rank-2'; }
        else { baseDelta = -(isCong ? 4 : 2) * bet; rankLabel = isCong ? 'Cóng' : 'Bét'; rClass = 'rank-4'; }
      } else {
        if (i === 0) { baseDelta = 1 * bet; rankLabel = 'Nhì'; rClass = 'rank-2'; }
        else if (i === 1) { baseDelta = -(isCong ? 4 : 1) * bet; rankLabel = isCong ? 'Cóng' : 'Ba'; rClass = 'rank-3'; }
        else { baseDelta = -(isCong ? 4 : 2) * bet; rankLabel = isCong ? 'Cóng' : 'Bét'; rClass = 'rank-4'; }
      }

      const netDelta = baseDelta - thui.penalty;
      loser.seat.roomScore = (loser.seat.roomScore || 0) + netDelta;
      totalWinnerGain -= netDelta;

      results.push({
        name: loser.seat.name,
        rankName: rankLabel,
        rankClass: rClass,
        metricText: `${loser.cardsCount} lá`,
        deltaCoins: netDelta,
        totalRoomScore: loser.seat.roomScore,
        details: thui.details
      });
    });
  }

  winnerResult.deltaCoins = totalWinnerGain;
  if (state.seats[winnerSeat]) {
    state.seats[winnerSeat].roomScore = (state.seats[winnerSeat].roomScore || 0) + totalWinnerGain;
    winnerResult.totalRoomScore = state.seats[winnerSeat].roomScore;
    state.lastWinnerId = state.seats[winnerSeat].id;
  }
  results.unshift(winnerResult);
  state.lastMatchResults = results;

  // Reset post-match cards
  state.hand = [];
  state.selectedCards.clear();
  state.activeTrick = null;
  state.passedSeats.clear();
  state.isReady = false;
  if (DOM.trickPile) DOM.trickPile.innerHTML = '';
  if (DOM.centerTrickLabel) DOM.centerTrickLabel.style.display = 'none';
  state.seats.forEach(s => {
    if (s) {
      s.cardCount = 0;
      s.isReady = !!s.isBot;
    }
  });

  publishHostLobbySummary();
  renderHand();
  renderTableSeats();
  updateGameControls();
  showScoreboard(results, false, 'tienlen');

  realtime.broadcast({
    type: 'MATCH_FINISHED',
    winnerSeat,
    winnerId: state.lastWinnerId,
    results,
    roomScores: state.seats.map(s => s ? { id: s.id, roomScore: s.roomScore || 0 } : null)
  });
}

function showScoreboard(results, isHistoryOnly = false, gameType = state.room?.gameType || 'tienlen') {
  if (!results || !results.length || !DOM.scoreboardRows) return;
  DOM.scoreboardRows.innerHTML = '';
  const winner = results[0];

  if (DOM.scoreboardColMetric) {
    DOM.scoreboardColMetric.textContent = gameType === 'loto' ? 'Vé / Bộ số' : 'Số lá';
  }

  if (isHistoryOnly) {
    if (DOM.scoreboardTitle) DOM.scoreboardTitle.textContent = '📊 LỊCH SỬ VÁN TRƯỚC';
    if (DOM.scoreboardSubtitle) DOM.scoreboardSubtitle.textContent = '';
    if (DOM.scoreboardPostGameActions) DOM.scoreboardPostGameActions.style.display = 'none';
    if (DOM.scoreboardHistoryActions) DOM.scoreboardHistoryActions.style.display = 'block';
  } else {
    if (DOM.scoreboardTitle) {
      DOM.scoreboardTitle.textContent = gameType === 'loto' ? '🎊 KẾT QUẢ KINH LÔ TÔ' : '🎉 KẾT QUẢ VÁN ĐẤU';
    }
    if (DOM.scoreboardSubtitle) {
      DOM.scoreboardSubtitle.textContent = winner
        ? `${winner.name} thắng +${(winner.deltaCoins || 0).toLocaleString('vi-VN')} điểm!`
        : '';
    }
    if (DOM.scoreboardPostGameActions) DOM.scoreboardPostGameActions.style.display = 'flex';
    if (DOM.scoreboardHistoryActions) DOM.scoreboardHistoryActions.style.display = 'none';
    if (DOM.btnScoreboardRematch) {
      DOM.btnScoreboardRematch.textContent = state.isHost ? 'Ván mới 🔄' : 'Tiếp tục chơi ✅';
    }
  }

  results.forEach(r => {
    const tr = document.createElement('tr');
    const metric = r.metricText || (r.cardsLeft !== undefined ? `${r.cardsLeft} lá` : '');
    tr.innerHTML = `
      <td class="scoreboard-rank ${r.rankClass || ''}">${escapeHtml(r.rankName)}</td>
      <td>
        <strong>${escapeHtml(r.name)}</strong>
        ${r.details?.length ? `<div style="font-size: 0.74rem; color: #64748b; margin-top: 2px;">${escapeHtml(r.details.join(', '))}</div>` : ''}
      </td>
      <td>${escapeHtml(metric)}</td>
      <td class="coin-delta ${r.deltaCoins >= 0 ? 'positive' : 'negative'}">
        ${r.deltaCoins >= 0 ? '+' : ''}${(r.deltaCoins || 0).toLocaleString('vi-VN')} điểm
      </td>
      <td>${formatScore(r.totalRoomScore || 0)}</td>
    `;
    DOM.scoreboardRows.appendChild(tr);
  });

  DOM.scoreboardModal?.classList.add('open');
}

function startTurnTimer() {
  clearInterval(state.turnTimerInterval);
  const totalTime = state.room?.turnTime !== undefined ? state.room.turnTime : 20;
  const myAbsIdx = (state.mySeatIndex >= 0) ? state.mySeatIndex : 0;
  const isMyTurn = (state.turnIndex === myAbsIdx && !state.isSpectator);
  const myTurnBadge = document.getElementById('myTurnTimerBadge');

  if (totalTime <= 0) {
    if (myTurnBadge) myTurnBadge.style.display = 'none';
    return;
  }

  state.timeLeft = totalTime;
  if (myTurnBadge) {
    myTurnBadge.style.display = isMyTurn ? 'flex' : 'none';
    myTurnBadge.textContent = String(totalTime);
  }

  [0, 1, 2, 3].forEach(idx => {
    const b = document.getElementById(`timer-badge-${idx}`);
    if (b) {
      b.style.display = (idx === state.turnIndex && !isMyTurn) ? 'flex' : 'none';
      b.textContent = String(totalTime);
    }
  });

  state.turnTimerInterval = setInterval(() => {
    state.timeLeft -= 1;
    if (myTurnBadge && isMyTurn) myTurnBadge.textContent = String(Math.max(0, state.timeLeft));
    const opp = document.getElementById(`timer-badge-${state.turnIndex}`);
    if (opp && !isMyTurn) opp.textContent = String(Math.max(0, state.timeLeft));

    if (isMyTurn && state.timeLeft <= 5 && state.timeLeft > 0) sound.playTick();

    if (state.timeLeft <= 0) {
      clearInterval(state.turnTimerInterval);
      if (isMyTurn) {
        if (state.activeTrick) {
          handlePassTurn(state.mySeatIndex, true);
        } else {
          const lowest = sortCards(state.hand)[0];
          if (lowest) {
            state.selectedCards.clear();
            state.selectedCards.add(lowest.id);
            handlePlayCards();
          }
        }
      }
    }
  }, 1000);
}

function showActionBubble(seatIndex, text, type = 'normal') {
  const myAbs = state.mySeatIndex >= 0 ? state.mySeatIndex : 0;
  const domBubbleId = seatIndex === myAbs ? 'bubble-0' : `bubble-${seatIndex}`;
  const bubble = document.getElementById(domBubbleId);
  if (bubble) {
    bubble.textContent = text;
    bubble.className = `action-bubble ${type}`;
    bubble.style.display = 'block';
    setTimeout(() => { bubble.style.display = 'none'; }, 2000);
  }
}

/* ============================================================================
   HOST PLAYER MANAGEMENT & SCORE ADJUSTMENTS (Supports Both Games)
   ============================================================================ */

function openTransferHostModal(seatIndex) {
  if (!state.isHost) return;
  const target = state.seats[seatIndex];
  if (!target) return;
  state.pendingTransferSeatIndex = seatIndex;
  if (DOM.transferTargetAvatar) DOM.transferTargetAvatar.textContent = target.avatar || '🤠';
  if (DOM.transferTargetName) DOM.transferTargetName.textContent = target.name;
  if (DOM.transferTargetSeatLabel) DOM.transferTargetSeatLabel.textContent = `Ghế ${seatIndex + 1} • ${target.isBot ? 'Bot AI' : 'Người chơi'}`;
  if (DOM.btnConfirmTransferHost) DOM.btnConfirmTransferHost.style.display = target.isBot ? 'none' : 'inline-flex';
  DOM.transferHostModal?.classList.add('open');
}

function openHostAdjustScoreModal() {
  if (!state.isHost) {
    showToast('⚠️ Chỉ Chủ Phòng mới có quyền chỉnh điểm!');
    return;
  }
  renderHostAdjustPlayerList();
  DOM.hostAdjustScoreModal?.classList.add('open');
}

function renderHostAdjustPlayerList() {
  if (!DOM.hostAdjustPlayerList) return;
  DOM.hostAdjustPlayerList.innerHTML = '';

  const isLoto = state.room?.gameType === 'loto';
  const items = isLoto
    ? state.loto.players.map((player, idx) => ({ player, idx }))
    : state.seats.map((player, idx) => ({ player, idx })).filter(x => x.player);

  items.forEach(({ player, idx }) => {
    const score = player.roomScore || 0;
    const card = document.createElement('div');
    card.className = 'adjust-player-card';
    card.innerHTML = `
      <div class="adjust-player-header">
        <div class="adjust-player-info">
          <span class="adjust-player-avatar">${player.avatar || '🤠'}</span>
          <div>
            <div class="adjust-player-name">${escapeHtml(player.name)}</div>
            <div class="adjust-player-seat-label">${isLoto ? 'Người chơi Lô Tô' : `Ghế ${idx + 1}`}</div>
          </div>
        </div>
        <div class="adjust-player-current-score">
          <span class="score-label">Điểm phòng</span>
          <span class="score-val ${score >= 0 ? 'positive' : 'negative'}">${score > 0 ? '+' : ''}${score.toLocaleString('vi-VN')} điểm</span>
        </div>
      </div>
      <div class="adjust-controls">
        <div class="adjust-quick-group">
          <button type="button" class="btn-quick-adjust minus" data-idx="${idx}" data-delta="-5">-5</button>
          <button type="button" class="btn-quick-adjust minus" data-idx="${idx}" data-delta="-1">-1</button>
          <button type="button" class="btn-quick-adjust reset" data-idx="${idx}" data-reset="1">🔄 Về 0</button>
          <button type="button" class="btn-quick-adjust plus" data-idx="${idx}" data-delta="1">+1</button>
          <button type="button" class="btn-quick-adjust plus" data-idx="${idx}" data-delta="5">+5</button>
        </div>
      </div>
    `;
    DOM.hostAdjustPlayerList.appendChild(card);
  });

  DOM.hostAdjustPlayerList.querySelectorAll('button').forEach(btn => {
    btn.onclick = () => {
      const idx = parseInt(btn.dataset.idx, 10);
      const list = isLoto ? state.loto.players : state.seats;
      const target = list[idx];
      if (!target) return;
      const oldScore = target.roomScore || 0;
      const newScore = btn.dataset.reset ? 0 : oldScore + parseInt(btn.dataset.delta, 10);
      target.roomScore = newScore;
      sound.playCoin();

      realtime.broadcast({
        type: 'HOST_ADJUSTED_SCORE',
        playerId: target.id,
        newScore
      });

      renderHostAdjustPlayerList();
      if (isLoto) renderLotoPlayersList();
      else renderTableSeats();
    };
  });
}

/* ============================================================================
   REALTIME LISTENERS (Lobby + Tiến Lên + Lô Tô)
   ============================================================================ */

function setupRealtimeListeners() {
  // Global Multi-Room Lobby Live Updates
  realtime.on('lobby-rooms-updated', (rooms) => {
    if (DOM.lobbyScreen?.classList.contains('active')) {
      renderLobbyRoomsList(rooms);
    }
  });

  // Host responds to newcomers requesting full room state
  realtime.on('REQUEST_TABLE_SYNC', (data) => {
    if (!state.isHost || !state.room) return;
    realtime.broadcast({
      type: 'TABLE_SYNC_REPLY',
      targetId: data.requesterId,
      room: state.room,
      gameStatus: state.gameStatus,
      // Tiến Lên payload
      seats: state.seats,
      activeTrick: state.activeTrick,
      turnIndex: state.turnIndex,
      isFirstTrickOfGame: state.isFirstTrickOfGame,
      // Lô Tô payload
      lotoPlayers: state.loto.players,
      lotoDrawnNumbers: state.loto.drawnNumbers,
      lotoMatchId: state.loto.matchId
    });
  });

  // Reply to requestLotoResync (joinRoomByCodeOrSummary handles its own first sync)
  realtime.on('TABLE_SYNC_REPLY', (data) => {
    if (data.targetId !== state.user?.id || !state.loto.syncRequestedAt) return;
    if (state.isHost || state.room?.gameType !== 'loto' || !data.room) return;
    state.loto.syncRequestedAt = 0;
    Object.assign(state.room, data.room);
    state.gameStatus = data.gameStatus || 'waiting';
    enterSyncedLotoRoom(data);
  });

  realtime.on('room-reconnected', requestLotoResync);

  realtime.on('ROOM_CLOSED_BY_HOST', () => {
    if (!state.isHost) {
      showToast('👑 Chủ phòng đã đóng bàn chơi.');
      leaveCurrentRoom();
    }
  });

  realtime.on('ROOM_CONFIG_UPDATED', (data) => {
    if (state.room && data.config) {
      Object.assign(state.room, data.config);
      if (state.room.gameType === 'loto') renderAllLotoUI();
      else renderTableSeats();
      showToast('⚙️ Chủ phòng đã cập nhật cài đặt bàn chơi!');
    }
  });

  realtime.on('HOST_ADJUSTED_SCORE', (data) => {
    if (!data) return;
    if (state.room?.gameType === 'loto') {
      const p = state.loto.players.find(x => x.id === data.playerId);
      if (p) p.roomScore = data.newScore;
      renderLotoPlayersList();
    } else {
      const s = state.seats.find(x => x && x.id === data.playerId);
      if (s) s.roomScore = data.newScore;
      renderTableSeats();
    }
    sound.playCoin();
  });

  realtime.on('TRANSFER_HOST', (data) => {
    if (!state.room || !data) return;
    state.room.hostId = data.newHostId;
    state.isHost = (state.user?.id === data.newHostId);

    if (state.room.gameType === 'loto') {
      state.loto.players.forEach(p => { p.isHost = (p.id === data.newHostId); });
      if (state.isHost && state.gameStatus === 'playing') {
        // The remaining balls lived on the previous host (often the TV): carry on with the undrawn numbers
        state.loto.pool = createLotoPool().filter(n => !state.loto.drawnSet.has(n));
        scheduleLotoAutoDraw();
      }
      renderAllLotoUI();
    } else {
      state.seats.forEach(s => { if (s) s.isHost = (s.id === data.newHostId); });
      renderTableSeats();
      updateGameControls();
    }

    if (state.isHost) {
      publishHostLobbySummary();
      showToast('👑 Bạn đã trở thành Chủ Phòng mới!');
    } else {
      showToast(`👑 ${data.newHostName} hiện là Chủ Phòng mới.`);
    }
  });

  realtime.on('PLAYER_LEFT_ROOM', (data) => {
    if (!data || !state.room) return;
    if (state.room.gameType === 'loto') {
      state.loto.players = state.loto.players.filter(p => p.id !== data.playerId);
      if (state.room.tvId === data.playerId) state.room.tvId = null; // the TV is gone: phones get the full screen back
      renderAllLotoUI();
    } else {
      state.seats.forEach((s, i) => {
        if (s && s.id === data.playerId) state.seats[i] = null;
      });
      renderTableSeats();
      updateGameControls();
    }
    if (state.isHost) publishHostLobbySummary();
    if (data.playerName) addChatMessage('Hệ thống', `${data.playerName} đã rời phòng.`);
  });

  realtime.on('LOCAL_PRESENCE_UPDATE', (data) => {
    if (data?.player) applyPlayerProfile(data.player);
  });

  realtime.on('CHAT_MSG', (data) => {
    addChatMessage(data.senderName, data.text);
  });

  /* ---- Tiến Lên Events ---- */
  realtime.on('PLAYER_TOOK_SLOT', (data) => {
    if (data.player && data.seatIndex !== undefined) {
      state.seats[data.seatIndex] = data.player;
      if (state.isHost) publishHostLobbySummary();
      renderTableSeats();
      updateGameControls();
      addChatMessage('Hệ thống', `${data.player.name} đã ngồi vào Ghế ${data.seatIndex + 1}.`);
    }
  });

  realtime.on('PLAYER_SWITCHED_SEAT', (data) => {
    if (!data || data.playerId === state.user?.id) return;
    const moving = state.seats[data.oldSeatIndex];
    if (moving) {
      state.seats[data.oldSeatIndex] = null;
      state.seats[data.newSeatIndex] = moving;
    }
    if (data.turnIndex !== undefined) state.turnIndex = data.turnIndex;
    if (Array.isArray(data.passedSeats)) state.passedSeats = new Set(data.passedSeats);
    renderTableSeats();
    updateGameControls();
  });

  realtime.on('PLAYER_READY_STATUS', (data) => {
    if (data && state.seats[data.seatIndex]) {
      state.seats[data.seatIndex].isReady = !!data.isReady;
      renderTableSeats();
      updateGameControls();
    }
  });

  realtime.on('START_SHUFFLE', () => {
    runShuffleAndDeal();
  });

  realtime.on('DEAL_HANDS', (data) => {
    if (state.isHost) return;
    if (DOM.shuffleOverlay) DOM.shuffleOverlay.style.display = 'none';
    DOM.scoreboardModal?.classList.remove('open');
    state.gameStatus = 'playing';
    state.activeTrick = null;
    state.passedSeats.clear();
    if (DOM.trickPile) DOM.trickPile.innerHTML = '';
    if (DOM.centerTrickLabel) DOM.centerTrickLabel.style.display = 'none';

    const myIdx = (state.mySeatIndex >= 0) ? state.mySeatIndex : 0;
    state.hand = (!state.isSpectator && data.hands[myIdx])
      ? data.hands[myIdx].map(c => new Card(c.rank, c.suit))
      : [];
    state.turnIndex = data.startingTurn;
    state.isFirstTrickOfGame = !!data.isFirstTrickOfGame;
    state.seats.forEach((s, idx) => {
      if (s && data.hands[idx]) s.cardCount = data.hands[idx].length;
    });
    renderHand();
    renderTableSeats();
    updateGameControls();
    startTurnTimer();
    if (data.startingReason) showToast(data.startingReason);
  });

  realtime.on('PLAY_CARDS', (data) => {
    if (data.seatIndex !== state.mySeatIndex) {
      const cards = data.cards.map(c => new Card(c.rank, c.suit));
      const combo = identifyCombination(cards);
      if (state.seats[data.seatIndex]) {
        state.seats[data.seatIndex].cardCount = Math.max(0, (state.seats[data.seatIndex].cardCount || 13) - cards.length);
      }
      executePlay(data.seatIndex, cards, combo, data.isChop, false);
      advanceTurn();
    }
  });

  realtime.on('PASS_TURN', (data) => {
    if (data.seatIndex !== state.mySeatIndex) {
      handlePassTurn(data.seatIndex, false);
    }
  });

  realtime.on('PLAYER_FINISHED_HAND', (data) => {
    if (state.isHost && data.winnerSeat !== undefined) {
      settleMatch(data.winnerSeat);
    }
  });

  realtime.on('MATCH_FINISHED', (data) => {
    if (state.isHost || !data) return;
    clearInterval(state.turnTimerInterval);
    state.gameStatus = 'finished';
    state.lastWinnerId = data.winnerId;

    if (Array.isArray(data.roomScores)) {
      data.roomScores.forEach((item, idx) => {
        if (item && state.seats[idx] && state.seats[idx].id === item.id) {
          state.seats[idx].roomScore = item.roomScore;
        }
      });
    }

    state.hand = [];
    state.selectedCards.clear();
    state.activeTrick = null;
    state.passedSeats.clear();
    state.isReady = false;
    state.seats.forEach(s => { if (s) { s.cardCount = 0; s.isReady = !!s.isBot; } });

    renderHand();
    renderTableSeats();
    updateGameControls();
    sound.playWin();
    if (Array.isArray(data.results)) {
      state.lastMatchResults = data.results;
      showScoreboard(data.results, false, 'tienlen');
    }
  });

  realtime.on('PLAYER_KICKED', (data) => {
    if (data.targetUserId === state.user?.id) {
      showToast('🚫 Bạn đã bị Chủ Phòng mời ra khỏi phòng.');
      leaveCurrentRoom();
      return;
    }
    if (state.seats[data.targetSeatIndex]) {
      state.seats[data.targetSeatIndex] = null;
      renderTableSeats();
      updateGameControls();
    }
  });

  /* ---- Lô Tô Events ---- */
  realtime.on('LOTO_PLAYER_JOINED', (data) => {
    if (!data?.player) return;
    const exists = state.loto.players.some(p => p.id === data.player.id);
    if (!exists) {
      state.loto.players.push(data.player);
      if (state.isHost) {
        broadcastLotoRoster();
        publishHostLobbySummary();
      }
      renderAllLotoUI();
      addChatMessage('Hội Lô Tô', `🎟️ ${data.player.name} đã tham gia phòng Lô Tô!`);
    }
  });

  realtime.on('LOTO_TV_MODE', (data) => {
    if (!data?.playerId || state.room?.gameType !== 'loto') return;
    if (data.on) {
      state.room.tvId = data.playerId;
      state.loto.players = state.loto.players.filter(p => p.id !== data.playerId);
    } else if (state.room.tvId === data.playerId) {
      state.room.tvId = null;
    }
    if (state.isHost) publishHostLobbySummary();
    renderAllLotoUI();
  });

  realtime.on('LOTO_ROSTER_SYNC', (data) => {
    if (Array.isArray(data?.players)) {
      state.loto.players = data.players;
      renderAllLotoUI();
    }
  });

  realtime.on('LOTO_SELECT_SHEETS', (data) => {
    const p = state.loto.players.find(x => x.id === data.playerId);
    if (p && Array.isArray(data.sheetIds)) {
      p.sheetIds = data.sheetIds;
      renderLotoPlayersList();
      renderLotoPickerGallery();
    }
  });

  realtime.on('LOTO_GAME_STARTED', (data) => {
    // Tabs of one browser get every message twice (BroadcastChannel + Supabase)
    if (state.gameStatus === 'playing' && data?.matchId && data.matchId === state.loto.matchId) return;
    DOM.scoreboardModal?.classList.remove('open');
    sound.playFanfare();
    state.gameStatus = 'playing';
    state.loto.matchId = data?.matchId || null;
    if (Array.isArray(data?.players)) state.loto.players = data.players;
    setLotoDrawnNumbers([]);
    state.loto.markedNumbers.clear();
    renderAllLotoUI();
    addChatMessage('Hội Lô Tô', '🎊 Ván Lô Tô bắt đầu! Chuẩn bị dò số...');
  });

  realtime.on('LOTO_BALL_DRAWN', (data) => {
    if (!data?.number || state.isHost || state.room?.gameType !== 'loto') return;
    if (data.matchId !== state.loto.matchId) {
      requestLotoResync(); // missed the start of this match
      return;
    }
    if (state.gameStatus !== 'playing' || data.seq <= state.loto.drawnNumbers.length) return; // late or duplicate
    if (data.seq > state.loto.drawnNumbers.length + 1) {
      requestLotoResync(); // missed at least one ball
      return;
    }
    applyLotoBallDrawn(data.number);
  });

  realtime.on('LOTO_CLAIM_KINH', (data) => {
    if (!state.isHost || state.gameStatus !== 'playing') return;
    // Host verifies the winning row against authoritative drawnSet!
    const sheet = getSheetById(data.sheetId);
    const prog = checkSheetProgress(sheet, state.loto.drawnSet);
    if (prog.winningRows.length > 0) {
      settleLotoWin(data.playerId, sheet.id, prog.winningRows[0].numbers);
    }
  });

  realtime.on('LOTO_MATCH_FINISHED', (data) => {
    if (state.isHost || !data) return;
    state.gameStatus = 'finished';
    if (Array.isArray(data.players)) state.loto.players = data.players;
    sound.playFanfare();
    renderAllLotoUI();
    if (Array.isArray(data.results)) {
      state.lastMatchResults = data.results;
      showScoreboard(data.results, false, 'loto');
      announceOnLotoTv(`🏆 ${data.winnerName} KINH RỒI!`, `${data.winnerName} kinh rồi`);
    }
  });
}

/* ============================================================================
   SHARED UI & CHAT BINDINGS
   ============================================================================ */

function addChatMessage(sender, text) {
  if (!DOM.chatMessages) return;
  const item = document.createElement('div');
  item.className = 'chat-msg-item';
  item.innerHTML = `<span class="chat-msg-sender">${escapeHtml(sender)}:</span> ${escapeHtml(text)}`;
  DOM.chatMessages.appendChild(item);
  DOM.chatMessages.scrollTop = DOM.chatMessages.scrollHeight;
}

function sendChatMessage(text) {
  if (!text.trim() || !state.user) return;
  addChatMessage(state.user.name, text);
  realtime.broadcast({
    type: 'CHAT_MSG',
    senderName: state.user.name,
    text
  });
}

function setupEventListeners() {
  if (DOM.btnGoHome) {
    DOM.btnGoHome.onclick = () => {
      if (!requireAuthenticated()) return;
      sound.playClick();
      if (state.room) {
        leaveCurrentRoom();
      } else {
        showScreen('lobbyScreen');
      }
    };
  }

  if (DOM.btnCloseCreateRoom) {
    DOM.btnCloseCreateRoom.onclick = () => DOM.createRoomModal?.classList.remove('open');
  }

  // Profile Modal
  if (DOM.btnOpenProfile) {
    DOM.btnOpenProfile.onclick = () => {
      if (!requireAuthenticated()) return;
      sound.playClick();
      if (DOM.profileNameInput) DOM.profileNameInput.value = state.user.name;
      document.querySelectorAll('#avatarChoices .avatar-option').forEach(opt => {
        opt.classList.toggle('selected', opt.dataset.avatar === state.user.avatar);
      });
      DOM.profileModal?.classList.add('open');
    };
  }
  if (DOM.btnCloseProfile) DOM.btnCloseProfile.onclick = () => DOM.profileModal?.classList.remove('open');

  let pendingProfileAvatar = null;
  document.querySelectorAll('#avatarChoices .avatar-option').forEach(el => {
    el.onclick = () => {
      sound.playClick();
      pendingProfileAvatar = el.dataset.avatar;
      document.querySelectorAll('#avatarChoices .avatar-option').forEach(o => o.classList.toggle('selected', o === el));
    };
  });

  if (DOM.profileForm) {
    DOM.profileForm.onsubmit = async (e) => {
      e.preventDefault();
      if (!state.user) return;
      sound.playClick();
      try {
        state.user = await realtime.updateAccountProfile(state.user, {
          name: DOM.profileNameInput.value,
          avatar: pendingProfileAvatar || state.user.avatar
        });
      } catch (err) {
        showToast(`⚠️ ${err.message}`);
        return;
      }
      pendingProfileAvatar = null;
      updateUserDisplay();
      if (state.room) {
        applyPlayerProfile(state.user);
        realtime.updatePresence({ name: state.user.name, avatar: state.user.avatar }); // tells the room
      }
      DOM.profileModal?.classList.remove('open');
      showToast('💾 Đã cập nhật username!');
    };
  }

  // Rules & Audio
  const openRules = () => { sound.playClick(); DOM.rulesModal?.classList.add('open'); };
  const closeRules = () => { sound.playClick(); DOM.rulesModal?.classList.remove('open'); };
  if (DOM.btnOpenRules) DOM.btnOpenRules.onclick = openRules;
  if (DOM.btnCloseRules) DOM.btnCloseRules.onclick = closeRules;
  if (DOM.btnConfirmRules) DOM.btnConfirmRules.onclick = closeRules;

  if (DOM.btnToggleAudio) {
    DOM.btnToggleAudio.onclick = () => {
      const muted = sound.toggleMute();
      DOM.btnToggleAudio.textContent = muted ? '🔇' : '🔊';
    };
  }

  // Invite triggers in Tiến Lên
  if (DOM.btnCopyInvite) DOM.btnCopyInvite.onclick = openInviteModal;
  if (DOM.tlmnRoomInfoBox) DOM.tlmnRoomInfoBox.onclick = openInviteModal;

  // Leave Room in Tiến Lên
  if (DOM.btnLeaveRoom) {
    DOM.btnLeaveRoom.onclick = () => {
      sound.playClick();
      leaveCurrentRoom();
    };
  }

  // 3-Dots Dropdown in Tiến Lên
  if (DOM.btnTableMenu && DOM.tableMenuDropdown) {
    DOM.btnTableMenu.onclick = (e) => {
      e.stopPropagation();
      sound.playClick();
      DOM.tableMenuDropdown.classList.toggle('open');
    };
  }
  if (DOM.menuItemHostSettings) {
    DOM.menuItemHostSettings.onclick = () => {
      DOM.tableMenuDropdown?.classList.remove('open');
      openCreateRoomModal('tienlen', true);
    };
  }
  if (DOM.menuItemHostAdjustScores) {
    DOM.menuItemHostAdjustScores.onclick = () => {
      DOM.tableMenuDropdown?.classList.remove('open');
      openHostAdjustScoreModal();
    };
  }
  if (DOM.menuItemInGameRules) {
    DOM.menuItemInGameRules.onclick = () => {
      DOM.tableMenuDropdown?.classList.remove('open');
      openRules();
    };
  }
  if (DOM.menuItemCopyInvite) {
    DOM.menuItemCopyInvite.onclick = () => {
      DOM.tableMenuDropdown?.classList.remove('open');
      openInviteModal();
    };
  }
  if (DOM.menuItemMatchHistory) {
    DOM.menuItemMatchHistory.onclick = () => {
      DOM.tableMenuDropdown?.classList.remove('open');
      if (state.lastMatchResults) showScoreboard(state.lastMatchResults, true);
      else showToast('ℹ️ Chưa có dữ liệu lịch sử ván trước.');
    };
  }
  if (DOM.menuItemChat) {
    DOM.menuItemChat.onclick = () => {
      DOM.tableMenuDropdown?.classList.remove('open');
      DOM.chatDrawer?.classList.toggle('open');
    };
  }
  if (DOM.menuItemLeaveRoom) {
    DOM.menuItemLeaveRoom.onclick = () => {
      DOM.tableMenuDropdown?.classList.remove('open');
      leaveCurrentRoom();
    };
  }

  // Tiến Lên Gameplay Buttons
  if (DOM.btnStartGame) DOM.btnStartGame.onclick = () => { sound.playClick(); requestStartGame(); };
  if (DOM.btnAddBotBtn) {
    DOM.btnAddBotBtn.onclick = () => {
      for (let i = 0; i < (state.room?.maxPlayers || 4); i++) {
        if (!state.seats[i] && i !== state.mySeatIndex) {
          addBotToSeat(i);
          break;
        }
      }
    };
  }
  if (DOM.btnReadyToggle) {
    DOM.btnReadyToggle.onclick = () => {
      sound.playClick();
      state.isReady = true;
      if (state.seats[state.mySeatIndex]) state.seats[state.mySeatIndex].isReady = true;
      realtime.broadcast({
        type: 'PLAYER_READY_STATUS',
        seatIndex: state.mySeatIndex,
        isReady: true
      });
      renderTableSeats();
      updateGameControls();
      showToast('✅ Đã sẵn sàng!');
    };
  }
  if (DOM.btnPlayCards) DOM.btnPlayCards.onclick = handlePlayCards;
  if (DOM.btnPassTurn) DOM.btnPassTurn.onclick = () => handlePassTurn(state.mySeatIndex, true);
  if (DOM.btnSortCards) {
    DOM.btnSortCards.onclick = () => {
      sound.dealCard();
      state.sortModeSuit = !state.sortModeSuit;
      renderHand();
    };
  }
  if (DOM.btnHintCards) {
    DOM.btnHintCards.onclick = () => {
      sound.playClick();
      const suggested = findSuggestedPlay(state.hand, state.activeTrick);
      if (suggested?.length) {
        state.selectedCards.clear();
        suggested.forEach(c => state.selectedCards.add(c.id));
        renderHand();
      } else {
        showToast('ℹ️ Không có bộ bài nào chặt được nước này.');
      }
    };
  }

  // Empty Seat & Host Player Management Modals
  if (DOM.btnConfirmSwitchSeat) {
    DOM.btnConfirmSwitchSeat.onclick = () => {
      DOM.emptySeatModal?.classList.remove('open');
      if (state.selectedEmptySeatIndex !== null) {
        switchPlayerSeat(state.mySeatIndex, state.selectedEmptySeatIndex);
        state.selectedEmptySeatIndex = null;
      }
    };
  }
  if (DOM.btnAddBotThisSeat) {
    DOM.btnAddBotThisSeat.onclick = () => {
      DOM.emptySeatModal?.classList.remove('open');
      if (state.selectedEmptySeatIndex !== null) {
        addBotToSeat(state.selectedEmptySeatIndex);
        state.selectedEmptySeatIndex = null;
      }
    };
  }
  if (DOM.btnCancelEmptySeatModal) DOM.btnCancelEmptySeatModal.onclick = () => DOM.emptySeatModal?.classList.remove('open');

  if (DOM.btnCloseAdjustScore) DOM.btnCloseAdjustScore.onclick = () => DOM.hostAdjustScoreModal?.classList.remove('open');
  if (DOM.btnCancelTransferHost) DOM.btnCancelTransferHost.onclick = () => DOM.transferHostModal?.classList.remove('open');
  if (DOM.btnQuickAdjustThisPlayer) {
    DOM.btnQuickAdjustThisPlayer.onclick = () => {
      DOM.transferHostModal?.classList.remove('open');
      openHostAdjustScoreModal();
    };
  }
  if (DOM.btnConfirmTransferHost) {
    DOM.btnConfirmTransferHost.onclick = () => {
      const idx = state.pendingTransferSeatIndex;
      const target = idx !== null ? state.seats[idx] : null;
      if (!state.isHost || !target) return;
      state.isHost = false;
      state.seats.forEach(s => { if (s) s.isHost = (s.id === target.id); });
      state.room.hostId = target.id;
      realtime.unpublishHostedRoom(state.room.id);
      realtime.broadcast({
        type: 'TRANSFER_HOST',
        newHostId: target.id,
        newHostName: target.name
      });
      DOM.transferHostModal?.classList.remove('open');
      renderTableSeats();
      updateGameControls();
    };
  }
  if (DOM.btnKickPlayer) {
    DOM.btnKickPlayer.onclick = () => {
      const idx = state.pendingTransferSeatIndex;
      const target = idx !== null ? state.seats[idx] : null;
      if (!state.isHost || !target) return;
      state.seats[idx] = null;
      realtime.broadcast({
        type: 'PLAYER_KICKED',
        targetUserId: target.id,
        targetSeatIndex: idx
      });
      DOM.transferHostModal?.classList.remove('open');
      publishHostLobbySummary();
      renderTableSeats();
      updateGameControls();
    };
  }

  // Scoreboard actions
  if (DOM.btnCloseScoreboard) DOM.btnCloseScoreboard.onclick = () => DOM.scoreboardModal?.classList.remove('open');
  if (DOM.btnScoreboardClose) DOM.btnScoreboardClose.onclick = () => DOM.scoreboardModal?.classList.remove('open');
  if (DOM.btnScoreboardLeave) {
    DOM.btnScoreboardLeave.onclick = () => {
      DOM.scoreboardModal?.classList.remove('open');
      leaveCurrentRoom();
    };
  }
  if (DOM.btnScoreboardRematch) {
    DOM.btnScoreboardRematch.onclick = () => {
      sound.playClick();
      DOM.scoreboardModal?.classList.remove('open');
      if (state.room?.gameType === 'loto') {
        state.gameStatus = 'waiting';
        setLotoDrawnNumbers([]);
        state.loto.markedNumbers.clear();
        renderAllLotoUI();
      } else if (state.isHost) {
        requestStartGame();
      } else {
        state.isReady = true;
        if (state.seats[state.mySeatIndex]) state.seats[state.mySeatIndex].isReady = true;
        realtime.broadcast({ type: 'PLAYER_READY_STATUS', seatIndex: state.mySeatIndex, isReady: true });
        renderTableSeats();
        updateGameControls();
      }
    };
  }

  // Chat
  if (DOM.btnToggleChat) DOM.btnToggleChat.onclick = () => DOM.chatDrawer?.classList.toggle('open');
  if (DOM.btnCloseChat) DOM.btnCloseChat.onclick = () => DOM.chatDrawer?.classList.remove('open');
  if (DOM.chatForm) {
    DOM.chatForm.onsubmit = (e) => {
      e.preventDefault();
      sendChatMessage(DOM.chatInput.value);
      DOM.chatInput.value = '';
    };
  }
  document.querySelectorAll('.quick-shout-btn').forEach(btn => {
    btn.onclick = () => {
      sound.playClick();
      sendChatMessage(btn.dataset.shout);
    };
  });

  // Close overlays on Escape or backdrop click
  window.addEventListener('click', (e) => {
    ['createRoomModal', 'inviteModal', 'profileModal', 'rulesModal', 'transferHostModal', 'hostAdjustScoreModal', 'emptySeatModal', 'scoreboardModal'].forEach(k => {
      if (e.target === DOM[k]) DOM[k]?.classList.remove('open');
    });
    if (DOM.tableMenuDropdown && !e.target.closest('#tableMenuWrapper')) {
      DOM.tableMenuDropdown.classList.remove('open');
    }
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      document.querySelectorAll('.modal-overlay.open').forEach(m => m.classList.remove('open'));
      DOM.tableMenuDropdown?.classList.remove('open');
    }
  });

  // pagehide rather than beforeunload: iOS Safari never fires the latter
  window.addEventListener('pagehide', () => {
    if (state.room) {
      if (state.isHost) realtime.unpublishHostedRoom(state.room.id);
      realtime.broadcast({
        type: 'PLAYER_LEFT_ROOM',
        playerId: state.user?.id,
        playerName: state.user?.name,
        seatIndex: state.mySeatIndex
      });
    }
  });
  // Restored from the back/forward cache after we announced leaving: enter again cleanly
  window.addEventListener('pageshow', (e) => { if (e.persisted) window.location.reload(); });
}

window.addEventListener('DOMContentLoaded', initApp);

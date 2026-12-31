const test = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const path = require('node:path');

const firebasePath = require.resolve('../server/firebaseAdmin');
const corePath = require.resolve('../server/socketHandler-core');
const profilePath = require.resolve('../server/playerProfile');

const originalSetTimeout = global.setTimeout;
const capturedOfflineTimeouts = [];
global.setTimeout = (callback, delay, ...args) => {
  if (delay === 90000) capturedOfflineTimeouts.push(callback);
  const timer = originalSetTimeout(callback, delay, ...args);
  if (delay >= 90000 && typeof timer.unref === 'function') timer.unref();
  return timer;
};

const fakePlayers = new Map();
const fakeAuth = {
  async verifyIdToken(token) {
    const uid = String(token).replace('token-', '');
    return { uid, email: uid + '@test.local', name: uid };
  }
};
const fakeDb = {
  collection(name) {
    assert.equal(name, 'players');
    return {
      doc(uid) {
        return {
          async get() {
            const data = fakePlayers.get(uid) || { nickname: uid, avatar: '🎮' };
            return { exists: true, data: () => data };
          },
          onSnapshot(callback) {
            callback({ exists: true, data: () => ({ banned: false }) });
            return () => {};
          }
        };
      }
    };
  },
  batch() {
    return { set() {}, async commit() {} };
  }
};
require.cache[firebasePath] = {
  id: firebasePath, filename: firebasePath, loaded: true,
  exports: { auth: fakeAuth, db: fakeDb, FieldValue: { increment: n => n } }
};
delete require.cache[corePath];
delete require.cache[profilePath];
const { handleSocket, rooms } = require('../server/socketHandler-core');

class FakeSocket {
  constructor(id) {
    this.id = id;
    this.connected = true;
    this.handlers = new Map();
    this.outgoing = [];
    this.rooms = new Set();
    this.rateLimits = new Map();
  }
  on(event, callback) { this.handlers.set(event, callback); return this; }
  emit(event, data) { this.outgoing.push({ event, data }); return this; }
  join(room) { this.rooms.add(room); return this; }
  leave(room) { this.rooms.delete(room); return this; }
  disconnect() {
    this.connected = false;
    this.handlers.get('disconnect')?.();
  }
  async clientEmit(event, ...args) {
    const handler = this.handlers.get(event);
    assert.ok(handler, 'Handler registrado: ' + event);
    return handler(...args);
  }
  last(event) { return [...this.outgoing].reverse().find(item => item.event === event); }
}

class FakeIO extends EventEmitter {
  constructor() { super(); this.sockets = new Map(); }
  to(target) {
    return { emit: (event, data) => {
      for (const socket of this.sockets.values()) {
        if (socket.rooms.has(target) || socket.id === target) socket.emit(event, data);
      }
    } };
  }
  connect(socket) {
    this.sockets.set(socket.id, socket);
    this.emit('connection', socket);
  }
}

function callbackEvent(socket, event, ...args) {
  return new Promise(resolve => socket.clientEmit(event, ...args, resolve));
}

test('quatro sockets autenticados iniciam mesa e jogador reconectado recupera estado sem duplicar assento', async () => {
  const io = new FakeIO();
  handleSocket(io);
  const sockets = [];
  for (let i = 0; i < 4; i++) {
    const socket = new FakeSocket('socket-' + i);
    io.connect(socket);
    const auth = await callbackEvent(socket, 'authenticate', 'token-user-' + i);
    assert.equal(auth.ok, true);
    sockets.push(socket);
  }

  const created = await callbackEvent(sockets[0], 'createRoom', {
    playerName: 'Jogador 0', options: { fillWithBots: false, visibility: 'private' }
  });
  assert.equal(created.ok, true);
  const roomCode = created.roomCode;
  for (let i = 1; i < 4; i++) {
    const joined = await callbackEvent(sockets[i], 'joinRoom', {
      roomCode, playerName: 'Jogador ' + i
    });
    assert.equal(joined.ok, true);
    assert.equal(joined.pending, true);
  }

  const room = rooms.get(roomCode);
  assert.ok(room?.game, 'Partida iniciada com quatro jogadores');
  assert.equal(room.players.length, 4);
  assert.equal(room.players.every(player => !player.isBot && player.online), true);
  assert.equal(room.game.turnStage, 'play');
  for (const socket of sockets) assert.ok(socket.last('gameStateRestore') || socket.last('handStart'));

  const playerIndex = room.game.currentPlayer;
  const oldSocket = sockets[playerIndex];
  const uid = room.players[playerIndex].uid;
  oldSocket.disconnect();
  assert.equal(room.players[playerIndex].online, false);

  const replacementSocket = new FakeSocket('socket-reconnect-' + playerIndex);
  io.connect(replacementSocket);
  const auth = await callbackEvent(replacementSocket, 'authenticate', 'token-' + uid);
  assert.equal(auth.ok, true);
  assert.equal(auth.reconnectAvailable, true);
  assert.equal(room.players[playerIndex].id, replacementSocket.id);
  assert.equal(room.players[playerIndex].online, true);
  assert.equal(room.players.filter(player => player.uid === uid).length, 1);
  assert.ok(replacementSocket.last('gameStateRestore'));
  assert.equal(room.game.turnStage, 'play');
  const restoredCard = room.game.hands[playerIndex][0];
  const played = await callbackEvent(replacementSocket, 'playCard', restoredCard);
  assert.equal(played.ok, true, 'jogador reconectado consegue jogar a carta da vez');
  assert.notEqual(room.game.currentPlayer, playerIndex);
  if (room.game.offlineActionTimer) clearTimeout(room.game.offlineActionTimer);
  for (const timer of room.offlineTimers.values()) clearTimeout(timer);
  room.offlineTimers.clear();
  room.game.cancelTimers?.();
  rooms.delete(roomCode);
});

test('socket desconectado durante aposta agenda fallback e reconexão cancela o fallback correto', async () => {
  const io = new FakeIO();
  handleSocket(io);
  const sockets = [];
  for (let i = 0; i < 4; i++) {
    const socket = new FakeSocket('bet-socket-' + i);
    io.connect(socket);
    await callbackEvent(socket, 'authenticate', 'token-bet-user-' + i);
    sockets.push(socket);
  }
  const created = await callbackEvent(sockets[0], 'createRoom', {
    playerName: 'Jogador 0', options: { fillWithBots: false, visibility: 'private' }
  });
  const roomCode = created.roomCode;
  for (let i = 1; i < 4; i++) await callbackEvent(sockets[i], 'joinRoom', { roomCode, playerName: 'Jogador ' + i });
  const room = rooms.get(roomCode);
  const challenger = room.game.currentPlayer;
  const result = await callbackEvent(sockets[challenger], 'callBet', 'truco');
  assert.equal(result.ok, true);
  const responder = room.game.betState.responderTeam;
  const responderIndex = room.players.findIndex((player, index) => index % 2 === responder);
  const oldSocket = sockets[responderIndex];
  oldSocket.disconnect();
  assert.ok(room.game.offlineActionTimer, 'Timer de resposta offline iniciado');
  const pendingTimer = room.game.offlineActionTimer;
  const reconnect = new FakeSocket('bet-reconnect-' + responderIndex);
  io.connect(reconnect);
  await callbackEvent(reconnect, 'authenticate', 'token-' + room.players[responderIndex].uid);
  assert.equal(room.players[responderIndex].online, true);
  assert.notEqual(room.game.offlineActionTimer, pendingTimer);
  if (room.game.offlineActionTimer) clearTimeout(room.game.offlineActionTimer);
  for (const timer of room.offlineTimers.values()) clearTimeout(timer);
  room.offlineTimers.clear();
  room.game.cancelTimers?.();
  rooms.delete(roomCode);
});


test('jogador desconectado vira bot após timeout de 90s sem duplicar assento', async () => {
  const io = new FakeIO();
  handleSocket(io);
  const sockets = [];
  for (let i = 0; i < 4; i++) {
    const socket = new FakeSocket('timeout-socket-' + i);
    io.connect(socket);
    await callbackEvent(socket, 'authenticate', 'token-timeout-user-' + i);
    sockets.push(socket);
  }
  const created = await callbackEvent(sockets[0], 'createRoom', {
    playerName: 'Timeout 0', options: { fillWithBots: false, visibility: 'private' }
  });
  const roomCode = created.roomCode;
  for (let i = 1; i < 4; i++) {
    await callbackEvent(sockets[i], 'joinRoom', { roomCode, playerName: 'Timeout ' + i });
  }
  const room = rooms.get(roomCode);
  const index = room.game.currentPlayer;
  const player = room.players[index];
  const oldSocketId = player.id;
  const before = capturedOfflineTimeouts.length;
  sockets[index].disconnect();
  const timeoutCallback = capturedOfflineTimeouts[before];
  assert.equal(typeof timeoutCallback, 'function', 'capturado timeout de 90 segundos');
  assert.equal(room.players[index].online, false);
  assert.equal(room.players[index].pendingReplace, true);

  timeoutCallback();

  assert.equal(room.players[index].isBot, true, 'assento substituído por bot');
  assert.equal(room.players[index].online, true);
  assert.notEqual(room.players[index].id, oldSocketId);
  assert.equal(room.players.filter(p => p.uid === player.uid).length, 0, 'jogador desconectado não duplicado');
  assert.equal(room.players.length, 4, 'mesa mantém exatamente quatro assentos');
  assert.ok(room.game, 'partida segue ativa');
  const reconnect = new FakeSocket('timeout-reconnect-' + index);
  io.connect(reconnect);
  const auth = await callbackEvent(reconnect, 'authenticate', 'token-' + player.uid);
  assert.equal(auth.ok, true, 'jogador autentica depois que o bot assumiu');
  assert.equal(auth.reconnectAvailable, true, 'servidor reconhece o assento temporariamente controlado pelo bot');
  assert.equal(room.players[index].isBot, false, 'assento volta ao controle humano');
  assert.equal(room.players[index].uid, player.uid, 'UID original é restaurado');
  assert.equal(room.players[index].online, true);
  assert.equal(room.players[index].pendingReplace, false);
  assert.equal(room.players[index].reconnectUid, undefined, 'marcador privado de retorno é removido');
  assert.equal(room.players.filter(p => p.uid === player.uid && !p.isBot).length, 1, 'não cria assento duplicado');
  assert.ok(reconnect.last('gameStateRestore'), 'estado atual da partida é enviado ao jogador');
  assert.equal(room.game.botTurnTimer, null, 'timer de jogada do bot é cancelado no retorno humano');
  const cardAfterTakeover = room.game.hands[index][0];
  const resumedPlay = await callbackEvent(reconnect, 'playCard', cardAfterTakeover);
  assert.equal(resumedPlay.ok, true, 'jogador consegue continuar a partida após o takeover');
  assert.notEqual(room.game.currentPlayer, index, 'a jogada avança uma única vez');
  for (const timer of room.offlineTimers.values()) clearTimeout(timer);
  room.offlineTimers.clear();
  room.game.cancelTimers?.();
  if (room.game.offlineActionTimer) clearTimeout(room.game.offlineActionTimer);
  rooms.delete(roomCode);
});

test('último humano pode retornar após takeover dos bots durante a janela de recuperação', async () => {
  const io = new FakeIO();
  handleSocket(io);
  const sockets = [];
  for (let i = 0; i < 4; i++) {
    const socket = new FakeSocket('all-offline-' + i);
    io.connect(socket);
    await callbackEvent(socket, 'authenticate', 'token-all-offline-' + i);
    sockets.push(socket);
  }
  const created = await callbackEvent(sockets[0], 'createRoom', {
    playerName: 'Offline 0', options: { fillWithBots: false, visibility: 'private' }
  });
  const roomCode = created.roomCode;
  for (let i = 1; i < 4; i++) {
    await callbackEvent(sockets[i], 'joinRoom', { roomCode, playerName: 'Offline ' + i });
  }
  const room = rooms.get(roomCode);
  const callbacks = [];
  for (const socket of sockets) {
    const before = capturedOfflineTimeouts.length;
    socket.disconnect();
    callbacks.push(capturedOfflineTimeouts[before]);
    callbacks.push(capturedOfflineTimeouts[before + 1]);
  }
  for (let i = 0; i < callbacks.length; i += 2) {
    assert.equal(typeof callbacks[i], 'function');
    callbacks[i]();
  }
  assert.equal(room.players.every(player => player.isBot), true, 'os quatro assentos foram assumidos por bots');
  for (let i = 1; i < callbacks.length; i += 2) callbacks[i]();
  assert.ok(room.allHumansGoneTimer, 'a sala aguarda uma janela adicional para retorno');
  assert.ok(rooms.has(roomCode), 'partida não é encerrada no mesmo instante do takeover');
  const reconnect = new FakeSocket('all-offline-reconnect');
  io.connect(reconnect);
  const auth = await callbackEvent(reconnect, 'authenticate', 'token-all-offline-0');
  assert.equal(auth.ok, true);
  assert.equal(room.players[0].isBot, false);
  assert.equal(room.players[0].uid, 'all-offline-0');
  assert.equal(room.players[0].online, true);
  assert.equal(room.allHumansGoneTimer, null, 'retorno cancela encerramento por ausência de humanos');
  assert.ok(reconnect.last('gameStateRestore'));
  for (const timer of room.offlineTimers.values()) clearTimeout(timer);
  room.offlineTimers.clear();
  room.game.cancelTimers?.();
  rooms.delete(roomCode);
});


test('partida aleatória atribui equipe conforme o assento ao entrar em sala aguardando', async () => {
  const io = new FakeIO();
  handleSocket(io);
  const host = new FakeSocket('random-host');
  const joiner = new FakeSocket('random-joiner');
  io.connect(host);
  io.connect(joiner);
  await callbackEvent(host, 'authenticate', 'token-random-host');
  await callbackEvent(joiner, 'authenticate', 'token-random-joiner');

  const created = await callbackEvent(host, 'createRoom', {
    playerName: 'Anfitrião', options: { fillWithBots: false, visibility: 'public' }
  });
  assert.equal(created.ok, true);
  const room = rooms.get(created.roomCode);
  assert.equal(room.players[0].team, 0);

  const joined = await callbackEvent(joiner, 'randomMatch', { playerName: 'Aleatório' });
  assert.equal(joined.roomCode, created.roomCode);
  assert.equal(joined.waiting, true);
  assert.equal(room.players.length, 2);
  assert.equal(room.players[1].team, 1, 'assento 1 pertence à equipe 1');
  assert.equal(room.players[0].team, 0);
  assert.equal(room.players[0].team, 0 % 2);
  assert.equal(room.players[1].team, 1 % 2);

  rooms.delete(created.roomCode);
});


test('mesma conta não pode entrar em duas salas diferentes', async () => {
  const io = new FakeIO();
  handleSocket(io);
  const publicHost = new FakeSocket('pending-public-host');
  const privateHost = new FakeSocket('pending-private-host');
  const entrant = new FakeSocket('pending-entrant');
  for (const socket of [publicHost, privateHost, entrant]) {
    io.connect(socket);
    await callbackEvent(socket, 'authenticate', 'token-' + socket.id);
  }

  const publicRoom = await callbackEvent(publicHost, 'createRoom', {
    playerName: 'Público', options: { fillWithBots: false, visibility: 'public' }
  });
  const privateRoom = await callbackEvent(privateHost, 'createRoom', {
    playerName: 'Privado', options: { fillWithBots: false, visibility: 'private' }
  });
  assert.equal(publicRoom.ok, true);
  assert.equal(privateRoom.ok, true);

  const firstRequest = await callbackEvent(entrant, 'randomMatch', { playerName: 'Entrante' });
  assert.equal(firstRequest.roomCode, publicRoom.roomCode);
  assert.equal(firstRequest.waiting, true);
  assert.equal(rooms.get(publicRoom.roomCode).players.some(player => player.uid === 'pending-entrant'), true);

  const secondRequest = await callbackEvent(entrant, 'joinRoom', {
    roomCode: privateRoom.roomCode, playerName: 'Entrante'
  });
  assert.match(secondRequest.error, /já está em uma partida/i);
  assert.equal(rooms.get(privateRoom.roomCode).pendingJoins.has('pending-entrant'), false);

  rooms.delete(publicRoom.roomCode);
  rooms.delete(privateRoom.roomCode);
});


test('sinais privados chegam somente ao remetente e ao parceiro humano, respeitando todos os assentos', async () => {
  const io = new FakeIO();
  handleSocket(io);
  const sockets = [];
  for (let i = 0; i < 4; i++) {
    const socket = new FakeSocket('signal-socket-' + i);
    io.connect(socket);
    const auth = await callbackEvent(socket, 'authenticate', 'token-signal-user-' + i);
    assert.equal(auth.ok, true);
    sockets.push(socket);
  }
  const created = await callbackEvent(sockets[0], 'createRoom', {
    playerName: 'Sinal 0', options: { fillWithBots: false, visibility: 'private' }
  });
  assert.equal(created.ok, true);
  const roomCode = created.roomCode;
  for (let i = 1; i < 4; i++) {
    const joined = await callbackEvent(sockets[i], 'joinRoom', { roomCode, playerName: 'Sinal ' + i });
    assert.equal(joined.ok, true);
  }
  const room = rooms.get(roomCode);
  assert.ok(room?.game);
  assert.equal(room.players.length, 4);
  assert.equal(room.players.every(player => !player.isBot && player.online), true);

  for (let senderIndex = 0; senderIndex < 4; senderIndex++) {
    for (const socket of sockets) socket.outgoing.length = 0;
    room.game.turnStage = 'play';
    room.game.currentPlayer = (senderIndex + 1) % 4;
    const blocked = await callbackEvent(sockets[senderIndex], 'sendSignal', { signal: 'copas' });
    assert.ok(blocked.error, 'não envia sinal fora dos próprios controles');
    assert.equal(sockets.every(socket => !socket.outgoing.some(item => item.event === 'privateSignal')), true);
    for (const socket of sockets) socket.outgoing.length = 0;
    room.game.currentPlayer = senderIndex;
    const result = await callbackEvent(sockets[senderIndex], 'sendSignal', { signal: 'copas' });
    assert.equal(result.ok, true);
    const partnerIndex = (senderIndex + 2) % 4;
    const recipients = sockets.map(socket => socket.outgoing.some(item => item.event === 'privateSignal'));
    assert.deepEqual(recipients, sockets.map((_, index) => index === senderIndex || index === partnerIndex));
    for (const index of [senderIndex, partnerIndex]) {
      const signal = sockets[index].last('privateSignal');
      assert.deepEqual(signal.data, { signal: 'copas', senderIndex });
    }
  }

  room.game.turnStage = 'respond';
  room.game.betState = { responderTeam: 1 };
  for (const socket of sockets) socket.outgoing.length = 0;
  const responseSignal = await callbackEvent(sockets[1], 'sendSignal', { signal: 'ouros' });
  assert.equal(responseSignal.ok, true, 'sinais também funcionam durante a resposta ao Truco');
  assert.deepEqual(sockets.map(socket => socket.outgoing.some(item => item.event === 'privateSignal')), [false, true, false, true]);

  room.game.turnStage = 'mao11Decision';
  room.game.maoDe11 = true;
  room.game.maoDe11DecisionMade = false;
  room.game.maoDe11Team = 0;
  for (const socket of sockets) socket.outgoing.length = 0;
  const mao11Signal = await callbackEvent(sockets[0], 'sendSignal', { signal: 'tres' });
  assert.equal(mao11Signal.ok, true, 'sinais também funcionam durante a decisão da Mão de 11');
  assert.deepEqual(sockets.map(socket => socket.outgoing.some(item => item.event === 'privateSignal')), [true, false, true, false]);

  for (const socket of sockets) socket.outgoing.length = 0;
  const invalid = await callbackEvent(sockets[0], 'sendSignal', { signal: 'mensagem-livre' });
  assert.equal(invalid.ok, undefined);
  assert.ok(invalid.error);
  assert.equal(sockets.every(socket => !socket.outgoing.some(item => item.event === 'privateSignal')), true);

  const humanPartner = room.players[2];
  room.players[2] = { ...humanPartner, isBot: true };
  room.game.turnStage = 'play';
  room.game.currentPlayer = 0;
  for (const socket of sockets) socket.outgoing.length = 0;
  const botPartnerSignal = await callbackEvent(sockets[0], 'sendSignal', { signal: 'zap' });
  assert.equal(botPartnerSignal.ok, true);
  assert.equal(sockets[0].last('privateSignal')?.data.signal, 'zap');
  assert.equal(sockets[2].last('privateSignal'), undefined, 'parceiro bot não recebe sinais');
  assert.equal(sockets[1].last('privateSignal'), undefined);
  assert.equal(sockets[3].last('privateSignal'), undefined);
  room.players[2] = humanPartner;

  assert.equal(Object.prototype.hasOwnProperty.call(room, 'signals'), false);
  assert.equal(Object.prototype.hasOwnProperty.call(room, 'privateSignals'), false);

  for (const timer of room.offlineTimers.values()) clearTimeout(timer);
  room.offlineTimers.clear();
  room.game?.cancelTimers?.();
  if (room.game?.offlineActionTimer) clearTimeout(room.game.offlineActionTimer);
  rooms.delete(roomCode);
});

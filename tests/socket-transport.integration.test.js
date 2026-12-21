const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { Server } = require('socket.io');
const { io: createClient } = require('socket.io-client');

const firebasePath = require.resolve('../server/firebaseAdmin');
const corePath = require.resolve('../server/socketHandler-core');
const profilePath = require.resolve('../server/playerProfile');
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
            return { exists: true, data: () => fakePlayers.get(uid) || { nickname: uid, avatar: '🎮' } };
          },
          onSnapshot(callback) {
            callback({ exists: true, data: () => ({ banned: false }) });
            return () => {};
          }
        };
      }
    };
  },
  batch() { return { set() {}, async commit() {} }; }
};
require.cache[firebasePath] = {
  id: firebasePath, filename: firebasePath, loaded: true,
  exports: { auth: fakeAuth, db: fakeDb, FieldValue: { increment: n => n } }
};
delete require.cache[corePath];
delete require.cache[profilePath];
const { handleSocket, rooms } = require('../server/socketHandler-core');

function emitAck(socket, event, ...args) {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('Timeout aguardando ACK de ' + event)), 5000);
    socket.emit(event, ...args, response => {
      clearTimeout(timeout);
      resolve(response);
    });
  });
}

test('transporte Socket.IO real conecta quatro jogadores, cria partida e recupera reconexão', async t => {
  const httpServer = http.createServer();
  const ioServer = new Server(httpServer, { cors: { origin: '*' } });
  handleSocket(ioServer);
  await new Promise(resolve => httpServer.listen(0, '127.0.0.1', resolve));
  const address = httpServer.address();
  const endpoint = 'http://127.0.0.1:' + address.port;
  const clients = [];
  let roomCode;

  t.after(async () => {
    for (const client of clients) client.disconnect();
    if (roomCode) {
      const room = rooms.get(roomCode);
      if (room) {
        for (const timer of room.offlineTimers.values()) clearTimeout(timer);
        room.offlineTimers.clear();
        room.game?.cancelTimers?.();
        if (room.game?.offlineActionTimer) clearTimeout(room.game.offlineActionTimer);
      }
      rooms.delete(roomCode);
    }
    await new Promise(resolve => ioServer.close(resolve));
    if (httpServer.listening) await new Promise(resolve => httpServer.close(resolve));
  });

  for (let i = 0; i < 4; i++) {
    const client = createClient(endpoint, { transports: ['websocket'], reconnection: false });
    clients.push(client);
    await new Promise((resolve, reject) => {
      client.once('connect', resolve);
      client.once('connect_error', reject);
    });
    const auth = await emitAck(client, 'authenticate', 'token-transport-user-' + i);
    assert.equal(auth.ok, true, 'autenticação do jogador ' + i);
  }

  const created = await emitAck(clients[0], 'createRoom', {
    playerName: 'Transporte 0', options: { fillWithBots: false, visibility: 'private' }
  });
  assert.equal(created.ok, true);
  roomCode = created.roomCode;
  for (let i = 1; i < 4; i++) {
    const joined = await emitAck(clients[i], 'joinRoom', { roomCode, playerName: 'Transporte ' + i });
    assert.equal(joined.ok, true);
  }

  const room = rooms.get(roomCode);
  assert.ok(room?.game);
  assert.equal(room.players.length, 4);
  assert.equal(room.players.filter(p => !p.isBot).length, 4);

  const current = room.game.currentPlayer;
  const uid = room.players[current].uid;
  const oldClient = clients[current];
  oldClient.disconnect();
  await new Promise(resolve => setTimeout(resolve, 60));
  assert.equal(room.players[current].online, false);

  const reconnect = createClient(endpoint, { transports: ['websocket'], reconnection: false });
  clients.push(reconnect);
  await new Promise((resolve, reject) => {
    reconnect.once('connect', resolve);
    reconnect.once('connect_error', reject);
  });
  const auth = await emitAck(reconnect, 'authenticate', 'token-' + uid);
  assert.equal(auth.ok, true);
  assert.equal(auth.reconnectAvailable, true);
  assert.equal(room.players[current].id, reconnect.id);
  assert.equal(room.players[current].online, true);
  assert.equal(room.players.filter(p => p.uid === uid).length, 1);
  assert.equal(room.game.turnStage, 'play');
  const card = room.game.hands[current][0];
  const played = await emitAck(reconnect, 'playCard', card);
  assert.equal(played.ok, true);
  assert.notEqual(room.game.currentPlayer, current);
});

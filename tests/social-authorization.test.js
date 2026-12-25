const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const firebasePath = require.resolve('../server/firebaseAdmin');
const socialPath = require.resolve('../server/social');

function createHarness() {
  const calls = { search: 0, friendshipReads: 0, updates: 0, deletes: 0, writes: 0 };
  const friendshipData = { uidA: 'member-a', uidB: 'member-b', requesterUid: 'member-a', status: 'pending' };
  const db = {
    collection(name) {
      if (name === 'players') {
        return {
          doc(uid) {
            return { async get() { return { exists: true, data: () => ({ nickname: uid, avatar: '🎮' }) }; } };
          },
          where() {
            return {
              limit() {
                return { async get() { calls.search += 1; return { forEach() {} }; } };
              }
            };
          }
        };
      }
      if (name === 'friendships') {
        return {
          where() {
            return { async get() { return { forEach() {} }; } };
          },
          doc() {
            return {
              async get() { calls.friendshipReads += 1; return { exists: true, data: () => friendshipData }; },
              async update() { calls.updates += 1; },
              async delete() { calls.deletes += 1; },
              async set() { calls.writes += 1; }
            };
          }
        };
      }
      throw new Error('Coleção inesperada: ' + name);
    }
  };

  require.cache[firebasePath] = {
    id: firebasePath,
    filename: firebasePath,
    loaded: true,
    exports: { db }
  };
  delete require.cache[socialPath];
  const { attachSocialHandlers } = require('../server/social');

  const connectionHandlers = [];
  const io = {
    on(event, callback) { if (event === 'connection') connectionHandlers.push(callback); },
    sockets: { sockets: new Map() }
  };
  const handlers = new Map();
  const emitted = [];
  const socket = {
    id: 'socket-test',
    connected: true,
    user: null,
    on(event, callback) { handlers.set(event, callback); },
    emit(event, payload) { emitted.push({ event, payload }); },
    clientEmit(event, ...args) {
      const handler = handlers.get(event);
      assert.ok(handler, 'Evento registrado: ' + event);
      return handler(...args);
    }
  };

  attachSocialHandlers(io);
  connectionHandlers.forEach(handler => handler(socket));
  return { socket, calls, emitted };
}

function ack(socket, event, ...args) {
  return new Promise(resolve => socket.clientEmit(event, ...args, resolve));
}

test('eventos sociais recusam socket sem autenticação antes de consultar Firestore', async () => {
  const h = createHarness();
  const result = await ack(h.socket, 'getFriends');
  assert.match(result.error, /Não autenticado/);
  assert.equal(h.calls.friendshipReads, 0);
});

test('eventos sociais recusam conta banida mesmo se o socket ainda estiver conectado', async () => {
  const h = createHarness();
  h.socket.user = { uid: 'banned-user', banned: true };
  const result = await ack(h.socket, 'searchPlayers', { nickname: 'jogador' });
  assert.match(result.error, /Conta banida/);
  assert.equal(h.calls.search, 0);
});

test('pesquisa de jogadores aplica limite por socket', async () => {
  const h = createHarness();
  h.socket.user = { uid: 'player-a', banned: false };
  for (let i = 0; i < 10; i += 1) {
    const result = await ack(h.socket, 'searchPlayers', { nickname: 'jogador' });
    assert.equal(result.ok, true);
  }
  const blocked = await ack(h.socket, 'searchPlayers', { nickname: 'jogador' });
  assert.match(blocked.error, /Muitas solicitações/);
  assert.equal(h.calls.search, 10);
});

test('jogador não pode aceitar solicitação de amizade que pertence a terceiros', async () => {
  const h = createHarness();
  h.socket.user = { uid: 'outsider', banned: false };
  const result = await ack(h.socket, 'respondFriend', { requestId: 'friendship-id', accept: true });
  assert.match(result.error, /inválida ou expirada/i);
  assert.equal(h.calls.updates, 0);
  assert.equal(h.calls.deletes, 0);
});

test('jogador não pode remover amizade de terceiros', async () => {
  const h = createHarness();
  h.socket.user = { uid: 'outsider', banned: false };
  const result = await ack(h.socket, 'removeFriend', { uid: 'member-b' });
  assert.match(result.error, /Acesso negado/);
  assert.equal(h.calls.deletes, 0);
});

test('presença só é atualizada após evento determinístico de autenticação, mesmo com validação demorada', async () => {
  const h = createHarness();

  // Simula Firebase demorando mais de 100 ms: antes do evento, ainda não há usuário.
  await new Promise(resolve => setTimeout(resolve, 130));
  assert.equal(h.emitted.some(item => item.event === 'friendsUpdate'), false);

  h.socket.user = { uid: 'authenticated-late', banned: false };
  assert.equal(typeof h.socket.onUserAuthenticated, 'function');
  await h.socket.onUserAuthenticated();

  assert.equal(h.emitted.some(item => item.event === 'friendsUpdate'), true);
});

test('core dispara callback interno e emite confirmação após preencher socket.user', () => {
  const source = fs.readFileSync(require.resolve('../server/socketHandler-core'), 'utf8');
  const userAssignment = source.indexOf('socket.user={uid:decodedToken.uid');
  const presenceHook = source.indexOf('socket.onUserAuthenticated?.();', userAssignment);
  const clientEvent = source.indexOf("socket.emit('userAuthenticated');", userAssignment);

  assert.ok(userAssignment >= 0, 'socket.user deve ser preenchido');
  assert.ok(presenceHook > userAssignment, 'presença deve ser sinalizada depois do preenchimento');
  assert.ok(clientEvent > presenceHook, 'evento de confirmação deve ser emitido depois do callback interno');
});

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync(require.resolve('../client/socket-auth.js'), 'utf8');

function createBridge(authResponse = { ok: true }) {
  const handlers = {};
  const emitted = [];
  const authTokens = [];
  const socket = {
    connected: false,
    on(event, callback) { handlers[event] = callback; return this; },
    emit(event, ...args) {
      emitted.push(event);
      if (event === 'authenticate') {
        authTokens.push(args[0]);
        if (typeof args[1] === 'function') args[1](authResponse);
      }
      return this;
    },
    disconnect() { this.connected = false; handlers.disconnect?.(); },
    connect() { this.connected = true; handlers.connect?.(); return this; }
  };
  let tokenListener = null;
  const auth = {
    currentUser: { uid: 'test-user', getIdToken: async () => 'test-token' },
    onIdTokenChanged(callback) { tokenListener = callback; }
  };
  const document = {
    getElementById() { return null; },
    createElement() {
      return { style: {}, setAttribute() {}, id: '' };
    },
    body: { appendChild() {} }
  };
  const fakeIo = () => socket;
  const window = {};
  vm.runInNewContext(source, {
    window,
    io: fakeIo,
    firebase: { auth: () => auth },
    document,
    console: { info() {}, warn() {}, error() {} },
    setTimeout: () => 1,
    clearTimeout() {}
  });
  return { socket, handlers, emitted, authTokens, wrappedIo: window.io, auth, notifyTokenChanged: user => tokenListener?.(user) };
}

test('login após conexão sem usuário reconecta, autentica socket e atualiza salas', async () => {
  const bridge = createBridge();
  bridge.auth.currentUser = null;
  const socket = bridge.wrappedIo();
  socket.connected = true;
  await bridge.handlers.connect();

  assert.equal(socket.__trucoManiaAuthenticated, false);
  assert.equal(bridge.emitted.includes('authenticate'), false);

  bridge.notifyTokenChanged(null);
  assert.equal(socket.connected, false);

  bridge.auth.currentUser = { uid: 'logged-user', getIdToken: async () => 'logged-token' };
  bridge.notifyTokenChanged(bridge.auth.currentUser);
  await new Promise(resolve => setImmediate(resolve));

  assert.equal(socket.__trucoManiaAuthenticated, true);
  assert.equal(socket.__trucoAuthUid, 'logged-user');
  assert.deepEqual(bridge.authTokens, ['logged-token']);
  assert.equal(bridge.emitted.filter(event => event === 'getRooms').length, 1);
});

test('evento protegido emitido antes da conexão aguarda autenticação e é enviado depois', async () => {
  const bridge = createBridge();
  const socket = bridge.wrappedIo();

  socket.emit('createRoom', { playerName: 'Teste' });
  assert.deepEqual(bridge.emitted, []);

  socket.connected = true;
  await bridge.handlers.connect();

  assert.deepEqual(bridge.emitted, ['authenticate', 'createRoom', 'getRooms']);
  assert.equal(socket.__trucoManiaAuthenticated, true);
});

test('falha de autenticação libera callbacks da fila com erro', async () => {
  const bridge = createBridge({ error: 'Token inválido' });
  const socket = bridge.wrappedIo();
  socket.connected = true;

  let callbackResult = null;
  socket.emit('createRoom', { playerName: 'Teste' }, result => { callbackResult = result; });
  await new Promise(resolve => setImmediate(resolve));

  assert.deepEqual(bridge.emitted, ['authenticate']);
  assert.equal(socket.__trucoManiaAuthenticated, false);
  assert.match(callbackResult?.error || '', /Sessão não autenticada/);
  assert.equal(socket.__trucoAuthQueue.length, 0);
});


test('troca de conta desconecta sessão antiga e autentica socket com novo UID', async () => {
  const bridge = createBridge();
  const socket = bridge.wrappedIo();
  socket.connected = true;
  await bridge.handlers.connect();
  assert.equal(socket.__trucoAuthUid, 'test-user');

  bridge.auth.currentUser = { uid: 'other-user', getIdToken: async () => 'other-token' };
  bridge.notifyTokenChanged(bridge.auth.currentUser);
  await new Promise(resolve => setImmediate(resolve));

  assert.equal(socket.connected, true);
  assert.equal(socket.__trucoManiaAuthenticated, true);
  assert.equal(socket.__trucoAuthUid, 'other-user');
  assert.deepEqual(bridge.emitted.filter(event => event === 'authenticate'), ['authenticate', 'authenticate']);
});


test('token atrasado da conta anterior não autentica socket após troca durante getIdToken', async () => {
  let resolveOldToken;
  const bridge = createBridge();
  bridge.auth.currentUser = { uid: 'old-user', getIdToken: () => new Promise(resolve => { resolveOldToken = resolve; }) };
  const socket = bridge.wrappedIo();
  socket.connected = true;
  const firstConnect = bridge.handlers.connect();
  await new Promise(resolve => setImmediate(resolve));

  bridge.auth.currentUser = { uid: 'new-user', getIdToken: async () => 'new-token' };
  bridge.notifyTokenChanged(bridge.auth.currentUser);
  resolveOldToken('old-token');
  await firstConnect;
  await new Promise(resolve => setImmediate(resolve));

  assert.equal(socket.__trucoAuthUid, 'new-user');
  assert.equal(socket.__trucoManiaAuthenticated, true);
  assert.equal(bridge.authTokens.includes('old-token'), false);
  assert.equal(bridge.authTokens.includes('new-token'), true);
});

test('logout durante espera de conexão libera callback da fila com erro', async () => {
  const bridge = createBridge();
  const socket = bridge.wrappedIo();

  let callbackResult = null;
  socket.emit('joinRoom', { roomId: 'sala-teste' }, result => { callbackResult = result; });
  assert.equal(socket.__trucoAuthQueue.length, 1);

  bridge.notifyTokenChanged(null);

  assert.equal(socket.__trucoAuthQueue.length, 0);
  assert.match(callbackResult?.error || '', /Sessão não autenticada/);
  assert.equal(bridge.emitted.includes('joinRoom'), false);
});

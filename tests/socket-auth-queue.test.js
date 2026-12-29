const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync(require.resolve('../client/socket-auth.js'), 'utf8');

function createBridge(authResponse = { ok: true }) {
  const handlers = {};
  const emitted = [];
  const authTokens = [];
  const tokenRequests = [];
  const dispatchedEvents = [];
  const authResponses = Array.isArray(authResponse) ? [...authResponse] : null;
  const socket = {
    connected: false,
    on(event, callback) { handlers[event] = callback; return this; },
    emit(event, ...args) {
      emitted.push(event);
      if (event === 'authenticate') {
        authTokens.push(args[0]);
        const response = authResponses ? (authResponses.shift() || { error: 'Resposta ausente.' }) : authResponse;
        if (typeof args[1] === 'function') args[1](response);
        if (response && !response.ok) handlers.authError?.({ message: response.error || 'Falha de autenticação.' });
      }
      return this;
    },
    disconnect() { this.connected = false; handlers.disconnect?.(); },
    connect() { this.connected = true; handlers.connect?.(); return this; }
  };
  let tokenListener = null;
  let authStateListener = null;
  const auth = {
    currentUser: {
      uid: 'test-user',
      getIdToken: async (forceRefresh = false) => {
        tokenRequests.push(Boolean(forceRefresh));
        return forceRefresh ? 'fresh-token' : 'test-token';
      }
    },
    onIdTokenChanged(callback) { tokenListener = callback; },
    onAuthStateChanged(callback) { authStateListener = callback; }
  };
  const document = {
    getElementById() { return null; },
    createElement() {
      return { style: {}, setAttribute() {}, id: '' };
    },
    body: { appendChild() {} },
    dispatchEvent(event) { dispatchedEvents.push(event); }
  };
  const fakeIo = () => socket;
  const window = {};
  vm.runInNewContext(source, {
    window,
    io: fakeIo,
    firebase: { auth: () => auth },
    document,
    CustomEvent: function CustomEvent(type, init) { this.type = type; this.detail = init?.detail; },
    console: { info() {}, warn() {}, error() {} },
    setTimeout: () => 1,
    clearTimeout() {}
  });
  return { socket, handlers, emitted, authTokens, tokenRequests, dispatchedEvents, wrappedIo: window.io, auth, notifyTokenChanged: user => tokenListener?.(user), notifyAuthStateChanged: user => authStateListener?.(user) };
}

test('login após conexão sem usuário reconecta, autentica socket e atualiza salas', async () => {
  const bridge = createBridge();
  bridge.auth.currentUser = null;
  const socket = bridge.wrappedIo();
  socket.connected = true;
  await bridge.handlers.connect();

  assert.equal(socket.__trucoManiaAuthenticated, false);
  assert.equal(bridge.emitted.includes('authenticate'), false);

  // O evento nulo inicial do token pode chegar antes da confirmação de
  // restauração do estado persistido; não deve derrubar o socket nem a fila.
  bridge.notifyTokenChanged(null);
  assert.equal(socket.connected, true);

  bridge.auth.currentUser = { uid: 'logged-user', getIdToken: async () => 'logged-token' };
  bridge.notifyAuthStateChanged(bridge.auth.currentUser);
  bridge.notifyTokenChanged(bridge.auth.currentUser);
  await new Promise(resolve => setImmediate(resolve));

  assert.equal(socket.__trucoManiaAuthenticated, true);
  assert.equal(socket.__trucoAuthUid, 'logged-user');
  assert.deepEqual(bridge.authTokens, ['logged-token']);
  assert.equal(bridge.emitted.filter(event => event === 'getRooms').length, 1);
});


test('primeira rejeição do token é recuperada com uma renovação antes de liberar a criação', async () => {
  const bridge = createBridge([
    { error: 'Token expirado', code: 'AUTH_INVALID' },
    { ok: true }
  ]);
  const socket = bridge.wrappedIo();
  socket.connected = true;
  let callbackResult = null;

  socket.emit('createRoom', { playerName: 'Teste' }, result => { callbackResult = result; });
  await new Promise(resolve => setImmediate(resolve));

  assert.equal(socket.__trucoManiaAuthenticated, true);
  assert.equal(socket.__trucoAuthUid, 'test-user');
  assert.deepEqual(bridge.emitted, ['authenticate', 'authenticate', 'createRoom', 'getRooms']);
  assert.deepEqual(bridge.authTokens, ['test-token', 'fresh-token']);
  assert.deepEqual(bridge.tokenRequests, [false, true]);
  assert.equal(callbackResult, null);
  assert.equal(bridge.dispatchedEvents.some(event => event.type === 'truco-auth-required'), false);
});

test('timeout de autenticação não inicia uma segunda tentativa concorrente', async () => {
  const bridge = createBridge({ error: 'Tempo limite ao autenticar o socket.' });
  const socket = bridge.wrappedIo();
  socket.connected = true;
  socket.emit('createRoom', { playerName: 'Teste' });
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(bridge.emitted, ['authenticate']);
  assert.equal(socket.__trucoManiaAuthenticated, false);
  assert.equal(bridge.dispatchedEvents.some(event => event.type === 'truco-auth-required'), true);
});

test('evento protegido reconecta socket desconectado quando a sessão Firebase está ativa', async () => {
  const bridge = createBridge();
  const socket = bridge.wrappedIo();
  let callbackResult = null;

  socket.connected = false;
  socket.emit('createRoom', { playerName: 'Teste' }, result => { callbackResult = result; });
  await new Promise(resolve => setImmediate(resolve));

  assert.equal(socket.connected, true);
  assert.equal(socket.__trucoManiaAuthenticated, true);
  assert.deepEqual(bridge.emitted, ['authenticate', 'createRoom', 'getRooms']);
  assert.equal(callbackResult, null);
  assert.equal(socket.__trucoAuthQueue.length, 0);
});

test('onIdTokenChanged nulo atrasado não invalida usuário confirmado pelo onAuthStateChanged', async () => {
  const bridge = createBridge();
  const socket = bridge.wrappedIo();
  socket.connected = true;
  const user = bridge.auth.currentUser;

  bridge.notifyAuthStateChanged(user);
  bridge.notifyTokenChanged(null);
  await new Promise(resolve => setImmediate(resolve));

  assert.equal(socket.connected, true);
  assert.equal(socket.__trucoManiaAuthenticated, true);
  assert.equal(socket.__trucoAuthUid, user.uid);
  assert.equal(bridge.emitted.filter(event => event === 'authenticate').length, 1);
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
  const bridge = createBridge({ error: 'Conta banida', code: 'ACCOUNT_BANNED' });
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
  bridge.notifyAuthStateChanged(bridge.auth.currentUser);
  await new Promise(resolve => setImmediate(resolve));
  socket.disconnect();
  bridge.auth.currentUser = null;
  socket.emit('joinRoom', { roomId: 'sala-teste' }, result => { callbackResult = result; });
  assert.equal(socket.__trucoAuthQueue.length, 1);

  bridge.notifyAuthStateChanged(null);
  bridge.notifyTokenChanged(null);

  assert.equal(socket.__trucoAuthQueue.length, 0);
  assert.match(callbackResult?.error || '', /Sessão não autenticada/);
  assert.equal(bridge.emitted.includes('joinRoom'), false);
});


test('evento protegido expira da fila e encaminha ao login se a sessão não for restaurada', async () => {
  const handlers = {};
  const emitted = [];
  const timers = new Map();
  const dispatchedEvents = [];
  let timerId = 0;
  let callbackResult = null;
  const socket = {
    connected: false,
    on(event, callback) { handlers[event] = callback; return this; },
    emit(event, ...args) { emitted.push(event); return this; },
    disconnect() { this.connected = false; handlers.disconnect?.(); },
    connect() { this.connected = true; handlers.connect?.(); return this; }
  };
  const auth = {
    currentUser: null,
    onIdTokenChanged(callback) { handlers.token = callback; }
  };
  const document = {
    getElementById() { return null; },
    createElement() { return { style: {}, setAttribute() {}, id: '' }; },
    body: { appendChild() {} },
    dispatchEvent(event) { dispatchedEvents.push(event); }
  };
  const window = {};
  vm.runInNewContext(source, {
    window,
    io: () => socket,
    firebase: { auth: () => auth },
    document,
    CustomEvent: function CustomEvent(type, init) { this.type = type; this.detail = init?.detail; },
    console: { info() {}, warn() {}, error() {} },
    setTimeout(callback, delay) { const id = ++timerId; timers.set(id, { callback, delay }); return id; },
    clearTimeout(id) { timers.delete(id); }
  });
  const wrapped = window.io();
  wrapped.emit('createRoom', { playerName: 'Teste' }, result => { callbackResult = result; });
  assert.equal(wrapped.__trucoAuthQueue.length, 1);
  const pending = [...timers.entries()].find(([, timer]) => timer.delay === 22000);
  assert.ok(pending, 'timeout de segurança deve cobrir as tentativas limitadas de autenticação');
  pending[1].callback();
  assert.equal(wrapped.__trucoAuthQueue.length, 0);
  assert.match(callbackResult?.error || '', /Tempo esgotado ao validar sua sessão/);
  assert.equal(callbackResult?.code, 'AUTH_REQUIRED');
  assert.equal(dispatchedEvents.some(event => event.type === 'truco-auth-required'), true);
  assert.equal(wrapped.connected, false);
  assert.deepEqual(emitted, []);
});


test('estado nulo inicial do token não é tratado como logout antes da restauração', async () => {
  const bridge = createBridge();
  bridge.auth.currentUser = null;
  const socket = bridge.wrappedIo();
  socket.connected = true;
  let callbackResult = null;

  socket.emit('createRoom', { playerName: 'Teste' }, result => { callbackResult = result; });
  bridge.notifyTokenChanged(null);

  assert.equal(socket.connected, true);
  assert.equal(socket.__trucoAuthQueue.length, 1);
  assert.equal(callbackResult, null);

  bridge.auth.currentUser = { uid: 'restored-user', getIdToken: async () => 'restored-token' };
  bridge.notifyAuthStateChanged(bridge.auth.currentUser);
  bridge.notifyTokenChanged(bridge.auth.currentUser);
  await new Promise(resolve => setImmediate(resolve));

  assert.equal(socket.__trucoManiaAuthenticated, true);
  assert.equal(socket.__trucoAuthUid, 'restored-user');
  assert.equal(socket.__trucoAuthQueue.length, 0);
  assert.equal(bridge.emitted.includes('createRoom'), true);
  assert.equal(callbackResult, null);
});

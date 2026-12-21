const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync(require.resolve('../client/socket-auth.js'), 'utf8');

function createBridge(authResponse = { ok: true }) {
  const handlers = {};
  const emitted = [];
  const socket = {
    connected: false,
    on(event, callback) { handlers[event] = callback; return this; },
    emit(event, ...args) {
      emitted.push(event);
      if (event === 'authenticate' && typeof args[1] === 'function') args[1](authResponse);
      return this;
    },
    disconnect() { this.connected = false; handlers.disconnect?.(); },
    connect() { this.connected = true; handlers.connect?.(); return this; }
  };
  const auth = {
    currentUser: { uid: 'test-user', getIdToken: async () => 'test-token' },
    onIdTokenChanged() {}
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
  return { socket, handlers, emitted, wrappedIo: window.io };
}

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

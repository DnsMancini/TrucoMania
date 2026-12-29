const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const appSource = read('server/app.js');
const gameSource = read('client/game.js');
const socketAuthSource = read('client/socket-auth.js');
const socketCoreSource = read('server/socketHandler-core.js');
const htmlSource = read('client/index.html');
const gameEventsSource = read('client/game-events.js');

test('servidor não injeta um segundo fluxo de autenticação ou lobby na página', () => {
  assert.doesNotMatch(appSource, /socketAuthScript|setupLobbyRoomControls|auth\.onAuthStateChanged/);
  assert.doesNotMatch(appSource, /createBtn|reconnectGameBtn/);
});

test('game.js é o único responsável por registrar o clique de Criar Sala', () => {
  const handlers = gameSource.match(/createBtn\.addEventListener\(['"]click['"]/g) || [];
  assert.equal(handlers.length, 1);
  assert.doesNotMatch(gameSource, /createBtn\.onclick\s*=/);
  assert.match(gameSource, /let creatingRoom\s*=\s*false/);
  assert.match(gameSource, /createBtn\.disabled\s*=\s*true/);
  assert.match(gameSource, /finishCreateRoomRequest\(\)/);
});

test('rejeição de autenticação é tratada como sessão inválida sem alerta duplicado', () => {
  assert.match(socketAuthSource, /code: 'AUTH_REQUIRED'/);
  assert.match(socketAuthSource, /truco-auth-required/);
  assert.match(gameSource, /result\?\.code === 'AUTH_REQUIRED'/);
  assert.match(socketCoreSource, /function requireAuth\(socket,callback\)[\s\S]*?socket\.emit\('authError'/);
});

test('retorno à partida continua no cliente após remover a injeção do servidor', () => {
  assert.match(gameSource, /function showReconnectButton\(\)/);
  assert.match(gameSource, /socket\.emit\('reconnectToGame'/);
  assert.match(gameSource, /socket\.on\('gameStateRestore',\s*hideReconnectButton\)/);
});

test('código da sala não depende de interceptador emit ignorado pela fila', () => {
  assert.doesNotMatch(gameEventsSource, /socket\.emit\s*=\s*function/);
  assert.match(gameEventsSource, /window\.trucoSetRoomCode\s*=\s*setRoomCode/);
  assert.match(gameSource, /window\.trucoSetRoomCode/);
});

test('HTML carrega a versão atual do controlador único do lobby', () => {
  assert.match(htmlSource, /game\\.js\\?v=36/);
  assert.match(htmlSource, /socket-auth\.js\?v=11/);
  assert.match(htmlSource, /game-events\.js\?v=8/);
});

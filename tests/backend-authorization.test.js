const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const adminSource = fs.readFileSync(require.resolve('../server/adminRoutes.js'), 'utf8');
const socketSource = fs.readFileSync(require.resolve('../server/socketHandler-core.js'), 'utf8');
const appSource = fs.readFileSync(require.resolve('../server/app.js'), 'utf8');

test('painel e todas as rotas administrativas ficam atrás do middleware de admin', () => {
  const guard = adminSource.indexOf('router.use(requireAdmin)');
  assert.notEqual(guard, -1, 'router.use(requireAdmin) deve existir');
  for (const route of ["router.get('/',", "router.get('/dashboard'", "router.get('/users'", "router.get('/user/:uid'", "router.post('/add-coins'", "router.post('/remove-coins'", "router.post('/ban-user'", "router.get('/transactions'", "router.get('/audit-logs'"]) {
    const position = adminSource.indexOf(route);
    assert.notEqual(position, -1, 'Rota ausente: ' + route);
    assert.ok(guard < position, 'Middleware deve ser registrado antes de ' + route);
  }
  assert.match(appSource, /app\.use\('\/admin',\s*adminRoutes\)/);
});

test('middleware administrativo exige Bearer token e valida Firebase ID token', () => {
  const start = adminSource.indexOf('async function requireAdmin');
  const end = adminSource.indexOf('router.use(requireAdmin)', start);
  const guard = adminSource.slice(start, end);
  assert.match(guard, /authorization/);
  assert.match(guard, /startsWith\('Bearer '\)/);
  assert.match(guard, /auth\.verifyIdToken\(token\)/);
  assert.match(guard, /status\(401\)/);
  assert.match(guard, /status\(403\)/);
  assert.match(guard, /role !== 'admin'/);
});

test('eventos que alteram partida ou perfil exigem autenticação no servidor', () => {
  const protectedEvents = ['refreshPlayerProfile', 'reconnectToGame', 'leaveRoom', 'createRoom', 'joinRoom', 'randomMatch', 'playCard', 'callBet', 'respondBet', 'respondMaoDe11', 'fleeHand'];
  for (const event of protectedEvents) {
    const start = socketSource.indexOf(`socket.on('${event}'`);
    assert.notEqual(start, -1, 'Evento ausente: ' + event);
    const next = socketSource.indexOf("socket.on('", start + 10);
    const handler = socketSource.slice(start, next === -1 ? undefined : next);
    assert.match(handler, /requireAuth\(socket/, 'Evento sem requireAuth: ' + event);
  }
});

test('somente listagem pública de salas pode ser consultada sem login', () => {
  const start = socketSource.indexOf("socket.on('getRooms'");
  const end = socketSource.indexOf("socket.on('leaveRoom'", start);
  const handler = socketSource.slice(start, end);
  assert.match(handler, /broadcastRooms\(io\)/);
  assert.doesNotMatch(handler, /createRoom|joinRoom|playCard|callBet/);
});

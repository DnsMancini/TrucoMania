const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const adminSource = fs.readFileSync(require.resolve('../server/adminRoutes.js'), 'utf8');
const adminAuthSource = fs.readFileSync(require.resolve('../server/adminAuth.js'), 'utf8');
const socketSource = fs.readFileSync(require.resolve('../server/socketHandler-core.js'), 'utf8');
const socketWrapperSource = fs.readFileSync(require.resolve('../server/socketHandler.js'), 'utf8');
const socialSource = fs.readFileSync(require.resolve('../server/social.js'), 'utf8');
const appSource = fs.readFileSync(require.resolve('../server/app.js'), 'utf8');

test('HTML do painel carrega para iniciar Firebase Auth e todas as APIs ficam atrás do middleware', () => {
  const page = adminSource.indexOf("router.get('/',");
  const guard = adminSource.indexOf('router.use(requireAdmin)');
  assert.notEqual(page, -1, 'Rota HTML do painel deve existir');
  assert.notEqual(guard, -1, 'router.use(requireAdmin) deve existir');
  assert.ok(page < guard, 'HTML deve carregar antes do middleware para inicializar Firebase Auth');
  assert.match(adminSource, /createRequireAdmin\(\{ auth, db \}\)/);
  for (const route of ["router.get('/dashboard'", "router.get('/users'", "router.get('/user/:uid'", "router.post('/add-coins'", "router.post('/remove-coins'", "router.post('/ban-user'", "router.get('/transactions'", "router.get('/audit-logs'"]) {
    const position = adminSource.indexOf(route);
    assert.notEqual(position, -1, 'Rota ausente: ' + route);
    assert.ok(guard < position, 'Middleware deve ser registrado antes de ' + route);
  }
  assert.match(appSource, /app\\.use\\('\/admin',\\s*adminRoutes\\)/);
});

test('middleware administrativo exige Bearer token, valida revogação e consulta papel atual', () => {
  assert.match(adminAuthSource, /startsWith\('Bearer '\)/);
  assert.match(adminAuthSource, /auth\.verifyIdToken\(token, true\)/);
  assert.match(adminAuthSource, /db\.collection\(collectionName\)/);
  assert.match(adminAuthSource, /TRUCOMANIA_ADMIN_UIDS/);\n  assert.match(adminAuthSource, /hasRoleRecord \? role === 'admin' : decoded\.admin === true/);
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

test('autenticação Socket.IO rejeita tokens revogados e bloqueia reautenticação no mesmo socket', () => {
  const start = socketSource.indexOf('async function authenticateSocket');
  const end = socketSource.indexOf('function requireAuth', start);
  const authenticate = socketSource.slice(start, end);
  assert.match(authenticate, /auth\.verifyIdToken\(token,true\)/);
  assert.match(socketWrapperSource, /packet\[0\] === 'authenticate' && socket\.user/);
});

test('todos os eventos sociais exigem identidade autenticada e recusam conta banida', () => {
  for (const event of ['getFriends', 'searchPlayers', 'addFriend', 'respondFriend', 'removeFriend']) {
    const start = socialSource.indexOf(`socket.on('${event}'`);
    assert.notEqual(start, -1, 'Evento social ausente: ' + event);
    const next = socialSource.indexOf("socket.on('", start + 10);
    const handler = socialSource.slice(start, next === -1 ? undefined : next);
    assert.match(handler, /requireSocialAccess\(socket/);
  }
  assert.match(socialSource, /socket\.user\.banned === true/);
});

test('eventos sociais têm limites contra spam por conexão', () => {
  for (const event of ['getFriends', 'searchPlayers', 'addFriend', 'respondFriend', 'removeFriend']) {
    assert.match(socialSource, new RegExp(event + ': \\{ windowMs:'));
  }
});

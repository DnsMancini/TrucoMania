const test = require('node:test');
const assert = require('node:assert/strict');
const { createRequireAdmin } = require('../server/adminAuth');

function createHarness({ decoded = { uid: 'user-1', email: 'user@example.com' }, userDoc = null, playerDoc = null, verifyError = null } = {}) {
  const calls = { verify: [], collection: [], next: 0, errors: [] };
  const auth = {
    async verifyIdToken(token, checkRevoked) {
      calls.verify.push({ token, checkRevoked });
      if (verifyError) throw verifyError;
      return decoded;
    }
  };
  const db = {
    collection(name) {
      calls.collection.push(name);
      return {
        doc(uid) {
          assert.equal(uid, decoded.uid);
          return { async get() {
            if (name === 'players') return playerDoc || { exists: false };
            return userDoc || { exists: false };
          } };
        }
      };
    }
  };
  const middleware = createRequireAdmin({ auth, db, logger: { error: (...args) => calls.errors.push(args) } });
  const req = { headers: { authorization: 'Bearer valid-token' } };
  const res = {
    statusCode: null,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; }
  };
  const next = () => { calls.next += 1; };
  return { middleware, req, res, next, calls };
}

test('admin exige Bearer token e valida revogação no Firebase Auth', async () => {
  const h = createHarness();
  await h.middleware(h.req, h.res, h.next);
  assert.deepEqual(h.calls.verify, [{ token: 'valid-token', checkRevoked: true }]);
  assert.equal(h.res.statusCode, 403);
  assert.equal(h.calls.next, 0);
});

test('admin aceita papel admin atual no documento users do servidor', async () => {
  const h = createHarness({ userDoc: { exists: true, data: () => ({ role: 'admin' }) } });
  await h.middleware(h.req, h.res, h.next);
  assert.equal(h.calls.next, 1);
  assert.equal(h.req.adminUser.uid, 'user-1');
  assert.equal(h.req.adminUser.role, 'admin');
});

test('conta banida não pode acessar o painel mesmo mantendo papel admin', async () => {
  const h = createHarness({
    userDoc: { exists: true, data: () => ({ role: 'admin' }) },
    playerDoc: { exists: true, data: () => ({ banned: true }) }
  });
  await h.middleware(h.req, h.res, h.next);
  assert.equal(h.res.statusCode, 403);
  assert.equal(h.res.body.error, 'Conta banida.');
  assert.equal(h.calls.next, 0);
});

test('papel user explícito bloqueia custom claim admin antigo', async () => {
  const h = createHarness({
    decoded: { uid: 'user-1', admin: true },
    userDoc: { exists: true, data: () => ({ role: 'user' }) }
  });
  await h.middleware(h.req, h.res, h.next);
  assert.equal(h.res.statusCode, 403);
  assert.equal(h.calls.next, 0);
});

test('custom claim admin permanece compatível quando não existe registro de papel', async () => {
  const h = createHarness({ decoded: { uid: 'legacy-admin', admin: true } });
  await h.middleware(h.req, h.res, h.next);
  assert.equal(h.calls.next, 1);
  assert.equal(h.req.adminUser.role, 'admin');
});

test('usuário comum sem papel admin recebe 403', async () => {
  const h = createHarness({ userDoc: { exists: true, data: () => ({ role: 'player' }) } });
  await h.middleware(h.req, h.res, h.next);
  assert.equal(h.res.statusCode, 403);
  assert.equal(h.res.body.error, 'Acesso negado.');
});

test('token revogado ou conta desativada recebe 401 sem executar a rota', async () => {
  const error = new Error('Token revoked');
  error.code = 'auth/id-token-revoked';
  const h = createHarness({ verifyError: error });
  await h.middleware(h.req, h.res, h.next);
  assert.equal(h.res.statusCode, 401);
  assert.equal(h.res.body.error, 'Autenticação inválida.');
  assert.equal(h.calls.next, 0);
});

test('ausência de token não consulta Firebase nem executa a rota', async () => {
  const h = createHarness();
  h.req.headers.authorization = 'Basic invalid';
  await h.middleware(h.req, h.res, h.next);
  assert.equal(h.res.statusCode, 401);
  assert.equal(h.calls.verify.length, 0);
  assert.equal(h.calls.collection.length, 0);
  assert.equal(h.calls.next, 0);
});

test('HTML do painel carrega antes da autenticação, mas APIs ficam atrás do middleware', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const source = fs.readFileSync(path.join(__dirname, '..', 'server', 'adminRoutes.js'), 'utf8');
  const pageRoute = source.indexOf("router.get('/', (_req, res) =>");
  const authMiddleware = source.indexOf('router.use(requireAdmin);');
  const dashboardRoute = source.indexOf("router.get('/dashboard'");
  assert.notEqual(pageRoute, -1);
  assert.notEqual(authMiddleware, -1);
  assert.notEqual(dashboardRoute, -1);
  assert.ok(pageRoute < authMiddleware, 'HTML precisa carregar para inicializar Firebase Auth');
  assert.ok(authMiddleware < dashboardRoute, 'middleware precisa proteger a API administrativa');
});

test('UID explicitamente configurado no servidor recebe papel admin mesmo sem role Firestore', async () => {
  const previous = process.env.TRUCOMANIA_ADMIN_UIDS;
  process.env.TRUCOMANIA_ADMIN_UIDS = 'other-user, user-1 ';
  try {
    const h = createHarness({
      decoded: { uid: 'user-1' },
      userDoc: { exists: true, data: () => ({ role: 'user' }) }
    });
    await h.middleware(h.req, h.res, h.next);
    assert.equal(h.calls.next, 1);
    assert.equal(h.req.adminUser.role, 'admin');
  } finally {
    if (previous === undefined) delete process.env.TRUCOMANIA_ADMIN_UIDS;
    else process.env.TRUCOMANIA_ADMIN_UIDS = previous;
  }
});

test('UID no allowlist do servidor continua bloqueado se a conta estiver banida', async () => {
  const previous = process.env.TRUCOMANIA_ADMIN_UIDS;
  process.env.TRUCOMANIA_ADMIN_UIDS = 'user-1';
  try {
    const h = createHarness({
      userDoc: { exists: true, data: () => ({ role: 'user' }) },
      playerDoc: { exists: true, data: () => ({ banned: true }) }
    });
    await h.middleware(h.req, h.res, h.next);
    assert.equal(h.res.statusCode, 403);
    assert.equal(h.res.body.error, 'Conta banida.');
    assert.equal(h.calls.next, 0);
  } finally {
    if (previous === undefined) delete process.env.TRUCOMANIA_ADMIN_UIDS;
    else process.env.TRUCOMANIA_ADMIN_UIDS = previous;
  }
});

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../client/auth/auth.js'), 'utf8');

function createAuthContext({ existingProfile = null, restoredUser = null } = {}) {
  const elements = new Map();
  const element = (id) => {
    if (!elements.has(id)) {
      elements.set(id, {
        id, style: {}, value: '', checked: false, disabled: false,
        textContent: '', classList: { add() {}, remove() {} },
        addEventListener() {}, setCustomValidity() {},
      });
    }
    return elements.get(id);
  };

  let savedProfile = null;
  const user = { uid: 'user-123', email: 'test@example.com', displayName: '  Nick   Test!!! ' };
  const db = {
    collection(name) {
      assert.equal(name, 'players');
      return {
        doc(uid) {
          assert.equal(uid, user.uid);
          return {
            async get() {
              return existingProfile
                ? { exists: true, data: () => existingProfile }
                : { exists: false };
            },
            async set(data) { savedProfile = data; },
          };
        },
      };
    },
  };
  const context = {
    console, setTimeout, clearTimeout,
    document: {
      getElementById: element,
      addEventListener() {},
      dispatchEvent() {},
      createElement: () => element('created-node'),
    },
    window: {},
    location: { reload() {} },
    firebase: { firestore: { FieldValue: { serverTimestamp: () => 'SERVER_TIMESTAMP' } } },
    auth: {
      currentUser: restoredUser || null,
      onAuthStateChanged(callback) { callback(restoredUser || null); return () => {}; },
    },
    db,
    UIEffects: { showToast() {}, showLoading() {}, hideLoading() {} },
    AuthTransitions: { animateLoading: async () => {} },
    CustomEvent: function CustomEvent(name, options) { this.type = name; this.detail = options?.detail; },
  };
  vm.createContext(context);
  vm.runInContext(source, context, { filename: 'client/auth/auth.js' });
  return { context, user, element, getSavedProfile: () => savedProfile };
}

test('perfil de fallback criado pelo cliente respeita os campos iniciais permitidos pelas regras Firestore', async () => {
  const harness = createAuthContext();
  const profile = await harness.context.loadUserProfile(harness.user);
  const saved = harness.getSavedProfile();

  assert.equal(profile.uid, harness.user.uid);
  assert.equal(profile.email, harness.user.email);
  assert.equal(profile.nickname, 'Nick Test');
  assert.equal(profile.coins, 0);
  assert.equal(profile.gems, 0);
  assert.equal(profile.rank, 'Iniciante');
  assert.equal(profile.wins, 0);
  assert.equal(profile.losses, 0);
  assert.equal(profile.createdAt, 'SERVER_TIMESTAMP');
  assert.deepEqual(Object.keys(saved).sort(), [
    'uid', 'email', 'nickname', 'coins', 'gems', 'rank',
    'avatar', 'wins', 'losses', 'createdAt'
  ].sort());
});

test('perfil existente é carregado sem sobrescrever dados do jogador', async () => {
  const existing = {
    uid: 'user-123', email: 'test@example.com', nickname: 'JogadorExistente',
    coins: 42, gems: 7, rank: 'Bronze', wins: 3, losses: 1,
  };
  const harness = createAuthContext({ existingProfile: existing });
  const profile = await harness.context.loadUserProfile(harness.user);

  assert.equal(profile.nickname, existing.nickname);
  assert.equal(profile.coins, existing.coins);
  assert.equal(profile.gems, existing.gems);
  assert.equal(harness.getSavedProfile(), null);
});


test('inicialização sem sessão encerra splash e mostra formulário de login', async () => {
  const harness = createAuthContext();
  await harness.context.initAuthFlow();
  await new Promise((resolve) => setTimeout(resolve, 550));

  assert.equal(harness.element('splashScreen').style.display, 'none');
  assert.equal(harness.element('authOverlay').style.display, 'flex');
  assert.equal(harness.element('loginScreen').style.display, 'flex');
});

test('sessão restaurada carrega perfil e libera lobby sem deixar splash por cima', async () => {
  const restored = {
    uid: 'user-123', email: 'test@example.com', nickname: 'PerfilRestaurado',
    coins: 21, gems: 4, rank: 'Bronze', wins: 2, losses: 0,
  };
  const harness = createAuthContext({ existingProfile: restored, restoredUser: { uid: 'user-123', email: 'test@example.com' } });
  await harness.context.initAuthFlow();

  assert.equal(harness.element('splashScreen').style.display, 'none');
  assert.equal(harness.element('authOverlay').style.display, 'none');
  assert.equal(harness.element('lobby').style.display, 'block');
  assert.equal(harness.element('playerDisplayName').textContent, 'PerfilRestaurado');
  assert.equal(harness.element('playerCoins').textContent, '21');
  assert.equal(harness.element('playerGems').textContent, '4');
});

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../client/auth/auth.js'), 'utf8');

function createAuthContext({ existingProfile = null, restoredUser = null, profileWriteError = null, profileReadError = null, signInError = null, resetEmailError = null, signOutError = null, persistenceError = null } = {}) {
  const elements = new Map();
  const documentHandlers = new Map();
  const toastMessages = [];
  const element = (id) => {
    if (!elements.has(id)) {
      elements.set(id, {
        id, style: {}, value: '', checked: false, disabled: false,
        textContent: '', classList: { add() {}, remove() {} },
        handlers: {}, addEventListener(event, callback) { this.handlers[event] = callback; }, setCustomValidity() {},
      });
    }
    return elements.get(id);
  };

  let savedProfile = null;
  let resetEmailCalls = 0;
  let signInCalls = 0;
  const persistenceCalls = [];
  const user = { uid: 'user-123', email: 'test@example.com', displayName: '  Nick   Test!!! ' };
  const db = {
    collection(name) {
      assert.equal(name, 'players');
      return {
        doc(uid) {
          assert.equal(uid, user.uid);
          return {
            async get() {
              if (profileReadError) throw profileReadError;
              return existingProfile
                ? { exists: true, data: () => existingProfile }
                : { exists: false };
            },
            async set(data) { if (profileWriteError) throw profileWriteError; savedProfile = data; },
          };
        },
      };
    },
  };
  user.updateProfile = async ({ displayName }) => { user.displayName = displayName; };
  const auth = {
    currentUser: restoredUser || null,
    onAuthStateChanged(callback) { callback(restoredUser || null); return () => {}; },
    async setPersistence(value) { persistenceCalls.push(value); if (persistenceError) throw persistenceError; },
    async createUserWithEmailAndPassword(email) { user.email = email; auth.currentUser = user; return { user }; },
    async signInWithEmailAndPassword() { signInCalls += 1; if (signInError) throw signInError; auth.currentUser = user; return { user }; },
    async sendPasswordResetEmail() { resetEmailCalls += 1; if (resetEmailError) throw resetEmailError; },
    async signOut() { if (signOutError) throw signOutError; auth.currentUser = null; },
  };
  const context = {
    console, setTimeout, clearTimeout,
    document: {
      getElementById: element,
      addEventListener(event, callback) { const handlers = documentHandlers.get(event) || []; handlers.push(callback); documentHandlers.set(event, handlers); },
      dispatchEvent() {},
      createElement: () => element('created-node'),
    },
    window: {},
    location: { reload() {} },
    firebase: { auth: { Auth: { Persistence: { LOCAL: 'LOCAL', SESSION: 'SESSION' } } }, firestore: { FieldValue: { serverTimestamp: () => 'SERVER_TIMESTAMP' } } },
    auth,
    db,
    UIEffects: { showToast(message, type) { toastMessages.push({ message, type }); }, showLoading() {}, hideLoading() {} },
    AuthTransitions: { animateLoading: async () => {} },
    CustomEvent: function CustomEvent(name, options) { this.type = name; this.detail = options?.detail; },
  };
  vm.createContext(context);
  vm.runInContext(source, context, { filename: 'client/auth/auth.js' });
  return { context, user, element, getSavedProfile: () => savedProfile, documentHandlers, toastMessages, getResetEmailCalls: () => resetEmailCalls, getSignInCalls: () => signInCalls, persistenceCalls };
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


test('cadastro não informa sucesso nem entra no lobby quando o perfil não pode ser salvo', async () => {
  const harness = createAuthContext({ profileWriteError: Object.assign(new Error('permission-denied'), { code: 'permission-denied' }) });
  for (const handler of harness.documentHandlers.get('DOMContentLoaded') || []) handler();

  harness.element('regEmail').value = 'novo@example.com';
  harness.element('regNickname').value = 'NovoJogador';
  harness.element('regPassword').value = 'senha123';
  harness.element('regConfirm').value = 'senha123';

  await harness.element('registerForm').handlers.submit({ preventDefault() {} });

  assert.equal(harness.context.auth.currentUser.uid, harness.user.uid);
  assert.equal(harness.element('lobby').style.display, undefined);
  assert.equal(harness.toastMessages.some(({ message, type }) => type === 'success' && message.includes('Conta criada')), false);
  assert.equal(harness.toastMessages.some(({ message, type }) => type === 'error' && message.includes('não foi possível salvar seu perfil')), true);
  assert.equal(harness.getSavedProfile(), null);
});


test('login com credencial inválida apresenta mensagem amigável', async () => {
  const harness = createAuthContext({
    signInError: Object.assign(new Error('Invalid login credentials'), { code: 'auth/invalid-credential' })
  });
  for (const handler of harness.documentHandlers.get('DOMContentLoaded') || []) handler();

  harness.element('loginEmail').value = 'test@example.com';
  harness.element('loginPassword').value = 'senha123';
  await harness.element('loginForm').handlers.submit({ preventDefault() {} });

  assert.equal(harness.toastMessages.some(({ message, type }) => type === 'error' && message === 'Email ou senha inválidos'), true);
  assert.equal(harness.element('lobby').style.display, undefined);
  assert.equal(harness.element('btnLogin').disabled, false);
});

test('login bem-sucedido carrega perfil e entra no lobby', async () => {
  const profile = {
    uid: 'user-123', email: 'test@example.com', nickname: 'JogadorLogin',
    coins: 12, gems: 3, rank: 'Iniciante', wins: 1, losses: 0
  };
  const harness = createAuthContext({ existingProfile: profile });
  for (const handler of harness.documentHandlers.get('DOMContentLoaded') || []) handler();

  harness.element('loginEmail').value = 'test@example.com';
  harness.element('loginPassword').value = 'senha123';
  await harness.element('loginForm').handlers.submit({ preventDefault() {} });

  assert.equal(harness.element('lobby').style.display, 'block');
  assert.equal(harness.element('playerDisplayName').textContent, 'JogadorLogin');
  assert.equal(harness.context.window.getCurrentUser().nickname, 'JogadorLogin');
  assert.equal(harness.element('btnLogin').disabled, false);
});

test('login não entra no lobby quando o perfil não pode ser carregado', async () => {
  const harness = createAuthContext({
    profileReadError: Object.assign(new Error('permission-denied'), { code: 'permission-denied' })
  });
  for (const handler of harness.documentHandlers.get('DOMContentLoaded') || []) handler();

  harness.element('loginEmail').value = 'test@example.com';
  harness.element('loginPassword').value = 'senha123';
  await harness.element('loginForm').handlers.submit({ preventDefault() {} });

  assert.equal(harness.context.auth.currentUser.uid, harness.user.uid);
  assert.equal(harness.context.window.getCurrentUser(), null);
  assert.equal(harness.element('lobby').style.display, undefined);
  assert.equal(harness.toastMessages.some(({ message, type }) => type === 'error' && message.includes('Sem permissão para acessar seu perfil')), true);
  assert.equal(harness.element('btnLogin').disabled, false);
});

test('recuperação de senha não revela se o email está cadastrado', async () => {
  const harness = createAuthContext({
    resetEmailError: Object.assign(new Error('User not found'), { code: 'auth/user-not-found' })
  });
  for (const handler of harness.documentHandlers.get('DOMContentLoaded') || []) handler();

  harness.element('forgotEmail').value = 'nao-cadastrado@example.com';
  await harness.element('forgotForm').handlers.submit({ preventDefault() {} });

  assert.equal(harness.getResetEmailCalls(), 1);
  assert.equal(harness.element('forgotForm').style.display, 'none');
  assert.equal(harness.element('forgotSuccess').style.display, 'block');
  assert.equal(harness.toastMessages.some(({ message, type }) => type === 'success' && message.includes('Se o email estiver cadastrado')), true);
  assert.equal(harness.toastMessages.some(({ message }) => message.includes('Email não encontrado')), false);
  assert.equal(harness.element('btnForgot').disabled, false);
});

test('recuperação de senha reabilita o botão após falha de rede', async () => {
  const harness = createAuthContext({
    resetEmailError: Object.assign(new Error('Network error'), { code: 'auth/network-request-failed' })
  });
  for (const handler of harness.documentHandlers.get('DOMContentLoaded') || []) handler();

  harness.element('forgotEmail').value = 'test@example.com';
  await harness.element('forgotForm').handlers.submit({ preventDefault() {} });

  assert.equal(harness.element('forgotForm').style.display, undefined);
  assert.equal(harness.element('forgotSuccess').style.display, undefined);
  assert.equal(harness.element('btnForgot').disabled, false);
  assert.equal(harness.toastMessages.some(({ message, type }) => type === 'error' && message.includes('Falha de conexão')), true);
});

test('logout limpa o perfil e retorna ao login somente após confirmação do Firebase', async () => {
  const profile = { uid: 'user-123', email: 'test@example.com', nickname: 'JogadorLogout', coins: 5 };
  const harness = createAuthContext({ existingProfile: profile, restoredUser: { uid: 'user-123', email: 'test@example.com' } });
  await harness.context.loadUserProfile(harness.user);

  await harness.context.window.logout();
  await new Promise(resolve => setTimeout(resolve, 320));

  assert.equal(harness.context.auth.currentUser, null);
  assert.equal(harness.context.window.getCurrentUser(), null);
  assert.equal(harness.element('lobby').style.display, 'none');
  assert.equal(harness.element('authOverlay').style.display, 'flex');
  assert.equal(harness.element('loginScreen').style.display, 'flex');
  assert.equal(harness.toastMessages.some(({ message, type }) => type === 'success' && message === 'Desconectado'), true);
});

test('falha no signOut mantém sessão e perfil ativos e permite tentar novamente', async () => {
  const profile = { uid: 'user-123', email: 'test@example.com', nickname: 'JogadorMantido', coins: 5 };
  const harness = createAuthContext({
    existingProfile: profile,
    restoredUser: { uid: 'user-123', email: 'test@example.com' },
    signOutError: Object.assign(new Error('network unavailable'), { code: 'auth/network-request-failed' })
  });
  await harness.context.loadUserProfile(harness.user);

  await harness.context.window.logout();

  assert.equal(harness.context.auth.currentUser.uid, 'user-123');
  assert.equal(harness.context.window.getCurrentUser().nickname, 'JogadorMantido');
  assert.equal(harness.element('lobby').style.display, undefined);
  assert.equal(harness.element('btnLogout').disabled, false);
  assert.equal(harness.toastMessages.some(({ message, type }) => type === 'error' && message.includes('Verifique sua conexão')), true);
});


test('login escolhe persistência LOCAL quando manter login está marcado', async () => {
  const harness = createAuthContext({ existingProfile: { uid: 'user-123', nickname: 'Persistente', coins: 0 } });
  for (const handler of harness.documentHandlers.get('DOMContentLoaded') || []) handler();
  harness.element('loginEmail').value = 'test@example.com';
  harness.element('loginPassword').value = 'senha123';
  harness.element('rememberMe').checked = true;
  await harness.element('loginForm').handlers.submit({ preventDefault() {} });
  assert.deepEqual(harness.persistenceCalls, ['LOCAL']);
  assert.equal(harness.element('lobby').style.display, 'block');
});

test('login escolhe persistência SESSION quando manter login está desmarcado', async () => {
  const harness = createAuthContext({ existingProfile: { uid: 'user-123', nickname: 'Sessao', coins: 0 } });
  for (const handler of harness.documentHandlers.get('DOMContentLoaded') || []) handler();
  harness.element('loginEmail').value = 'test@example.com';
  harness.element('loginPassword').value = 'senha123';
  harness.element('rememberMe').checked = false;
  await harness.element('loginForm').handlers.submit({ preventDefault() {} });
  assert.deepEqual(harness.persistenceCalls, ['SESSION']);
  assert.equal(harness.element('lobby').style.display, 'block');
});

test('falha ao aplicar persistência é registrada e login segue com configuração atual', async () => {
  const harness = createAuthContext({
    existingProfile: { uid: 'user-123', nickname: 'FallbackPersistencia', coins: 0 },
    persistenceError: new Error('persistence unavailable')
  });
  for (const handler of harness.documentHandlers.get('DOMContentLoaded') || []) handler();
  harness.element('loginEmail').value = 'test@example.com';
  harness.element('loginPassword').value = 'senha123';
  harness.element('rememberMe').checked = true;
  await harness.element('loginForm').handlers.submit({ preventDefault() {} });
  assert.deepEqual(harness.persistenceCalls, ['LOCAL']);
  assert.equal(harness.element('lobby').style.display, 'block');
  assert.equal(harness.element('btnLogin').disabled, false);
});


test('duplo submit rápido no login executa apenas uma tentativa Firebase', async () => {
  const harness = createAuthContext({ existingProfile: { uid: 'user-123', nickname: 'UnicoLogin', coins: 0 } });
  for (const handler of harness.documentHandlers.get('DOMContentLoaded') || []) handler();
  harness.element('loginEmail').value = 'test@example.com';
  harness.element('loginPassword').value = 'senha123';
  const submit = harness.element('loginForm').handlers.submit;
  await Promise.all([submit({ preventDefault() {} }), submit({ preventDefault() {} })]);
  assert.equal(harness.getSignInCalls(), 1);
  assert.equal(harness.element('btnLogin').disabled, false);
  assert.equal(harness.element('lobby').style.display, 'block');
});

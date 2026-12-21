const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const authSource = fs.readFileSync(path.join(root, 'client/auth/auth.js'), 'utf8');
const htmlSource = fs.readFileSync(path.join(root, 'client/index.html'), 'utf8');

test('auth startup does not register a second unguarded Firebase observer', () => {
  assert.equal(
    /^\s*auth\.onAuthStateChanged\s*\(/m.test(authSource),
    false,
    'A restauração inicial deve ser controlada apenas por initAuthFlow().'
  );
});

test('DOMContentLoaded always starts the guarded authentication flow', () => {
  assert.match(
    authSource,
    /document\.addEventListener\('DOMContentLoaded',[\s\S]*?initAuthFlow\(\)/
  );
  assert.match(authSource, /typeof firebase === 'undefined' \|\| typeof auth === 'undefined'/);
});

test('auth script URL is versioned to bypass the previously cached startup code', () => {
  assert.match(htmlSource, /auth\/auth\.js\?v=3/);
});

test('restored Firebase session hides splash before entering the lobby', () => {
  const enterLobbyBody = authSource.match(/function enterLobby\(\) \{([\s\S]*?)\n\}/)?.[1] || '';
  assert.match(enterLobbyBody, /splashScreen\.style\.display\s*=\s*'none'/);
  assert.match(enterLobbyBody, /splashScreen\.style\.opacity\s*=\s*'0'/);
});


test('perfil restaurado normaliza nickname para respeitar as regras de criação do Firestore', () => {
  assert.match(authSource, /function normalizarNicknamePerfil\(value\)/);
  assert.match(authSource, /\.slice\(0, 15\)/);
  assert.match(authSource, /candidate\.length >= 3 \? candidate : 'Jogador'/);
  assert.match(authSource, /const nickname = normalizarNicknamePerfil\(user\.displayName \|\| emailNome \|\| 'Jogador'\)/);
});

test('criação alternativa de perfil inclui o email exigido pelas regras do Firestore', () => {
  const saveBody = authSource.match(/async function saveProfileNickname\(uid, nickname\) \{([\s\S]*?)\n\}/)?.[1] || '';
  assert.match(saveBody, /email: auth\.currentUser\?\.email \|\| ''/);
});

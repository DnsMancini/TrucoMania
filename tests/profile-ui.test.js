const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const adminJs = fs.readFileSync(require.resolve('../client/admin.js'), 'utf8');
const adminHtml = fs.readFileSync(require.resolve('../client/admin.html'), 'utf8');
const gameJs = fs.readFileSync(require.resolve('../client/game.js'), 'utf8');
const socketCore = fs.readFileSync(require.resolve('../server/socketHandler-core.js'), 'utf8');
const profileJs = fs.readFileSync(require.resolve('../client/auth/profile.js'), 'utf8');

test('painel administrativo prioriza nickname e exibe avatar', () => {
  assert.match(adminJs, /u\.nickname\s*\|\|\s*u\.displayName/);
  assert.match(adminJs, /function renderUserAvatar/);
  assert.match(adminHtml, /<th>Avatar<\/th><th>Nickname<\/th>/);
});

test('mesa atualiza avatar de todos os jogadores e restringe origem da imagem', () => {
  assert.match(gameJs, /function updatePlayerAvatar/);
  assert.match(gameJs, /updatePlayerAvatar\(slotId,player\)/);
  assert.match(gameJs, /firebasestorage\.googleapis\.com/);
  assert.match(gameJs, /storage\.googleapis\.com/);
});

test('avatar alterado é relido do Firestore antes de atualizar a mesa', () => {
  assert.match(socketCore, /socket\.on\('refreshPlayerProfile'/);
  assert.match(socketCore, /sanitizePlayerProfile\(snap\.data\(\)\)/);
  assert.match(profileJs, /emit\('refreshPlayerProfile'/);
});

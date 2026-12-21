const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const rules = fs.readFileSync(require.resolve('../firestore.rules'), 'utf8');

test('perfil Firestore só pode ser lido pelo próprio usuário', () => {
  assert.match(rules, /allow read: if request\.auth != null\s*&& request\.auth\.uid == userId/);
});

test('criação de perfil exige saldo inicial zero e campos controlados', () => {
  assert.match(rules, /request\.resource\.data\.coins == 0/);
  assert.match(rules, /request\.resource\.data\.gems == 0/);
  assert.match(rules, /request\.resource\.data\.rank == 'Iniciante'/);
  assert.match(rules, /request\.resource\.data\.createdAt == request\.time/);
});

test('cliente não pode alterar moedas, gems, rank ou estatísticas após cadastro', () => {
  const updateBlock = rules.split('allow update: if')[1]?.split('allow delete:')[0] || '';
  assert.match(updateBlock, /affectedKeys\(\)\.hasOnly\(\[\s*'nickname', 'avatar', 'avatarUrl'/);
  assert.doesNotMatch(updateBlock, /'coins'|'gems'|'rank'|'wins'|'losses'/);
  assert.match(rules, /allow delete: if false/);
});


test('upload de foto permite avatar nulo somente quando avatarUrl é uma string válida', () => {
  const updateBlock = rules.split('allow update: if')[1]?.split('allow delete:')[0] || '';
  assert.match(updateBlock, /request\.resource\.data\.avatar == null/);
  assert.match(updateBlock, /request\.resource\.data\.avatarUrl is string/);
  assert.match(updateBlock, /request\.resource\.data\.avatarUrl\.size\(\) <= 2048/);
});

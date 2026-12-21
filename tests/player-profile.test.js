const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizeAvatarUrl, sanitizePlayerProfile, toPlayerSummary } = require('../server/playerProfile');

test('perfil aceita somente URL HTTPS do Firebase Storage', () => {
  const valid = 'https://firebasestorage.googleapis.com/v0/b/trucomania/o/avatar.jpg?alt=media&token=abc';
  assert.equal(normalizeAvatarUrl(valid), valid);
  assert.equal(normalizeAvatarUrl('http://firebasestorage.googleapis.com/avatar.jpg'), null);
  assert.equal(normalizeAvatarUrl('https://example.com/avatar.jpg'), null);
  assert.equal(normalizeAvatarUrl('javascript:alert(1)'), null);
});

test('resumo público mantém nickname e avatar do jogador sem expor dados privados', () => {
  const summary = toPlayerSummary({
    name: 'Denis',
    nickname: 'dnsmancini',
    avatar: '🃏',
    avatarUrl: 'https://firebasestorage.googleapis.com/v0/b/trucomania/o/avatar.jpg?alt=media',
    email: 'private@example.com',
    uid: 'private-uid',
    online: true
  });

  assert.deepEqual(summary, {
    name: 'Denis',
    isBot: false,
    online: true,
    nickname: 'dnsmancini',
    avatar: '🃏',
    avatarUrl: 'https://firebasestorage.googleapis.com/v0/b/trucomania/o/avatar.jpg?alt=media'
  });
  assert.equal('email' in summary, false);
  assert.equal('uid' in summary, false);
});

test('bots recebem avatar padrão e URL personalizada é removida', () => {
  const summary = toPlayerSummary({ name: 'Bot 1', isBot: true, avatar: '🦁', avatarUrl: 'https://example.com/x.png' });
  assert.equal(summary.avatar, '🤖');
  assert.equal(summary.avatarUrl, null);
});

test('nickname e avatar têm limites e valores padrão', () => {
  const profile = sanitizePlayerProfile({ nickname: '  Nome   Muito   Comprido  ', avatar: '', avatarUrl: 'https://example.com/x.png' });
  assert.equal(profile.nickname, 'Nome Muito Comp');
  assert.equal(profile.avatar, '🎮');
  assert.equal(profile.avatarUrl, null);
});

const ALLOWED_AVATAR_HOSTS = new Set([
  'firebasestorage.googleapis.com',
  'storage.googleapis.com'
]);

function normalizeAvatarUrl(value) {
  if (typeof value !== 'string' || value.length > 2048) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || !ALLOWED_AVATAR_HOSTS.has(url.hostname)) return null;
    if (url.username || url.password) return null;
    return url.toString();
  } catch {
    return null;
  }
}

function sanitizePlayerProfile(data) {
  const source = data && typeof data === 'object' ? data : {};
  const nickname = typeof source.nickname === 'string'
    ? source.nickname.trim().replace(/\s+/g, ' ').slice(0, 15)
    : '';
  const avatar = typeof source.avatar === 'string' && source.avatar.trim()
    ? source.avatar.trim().slice(0, 16)
    : '🎮';

  return {
    nickname,
    avatar,
    avatarUrl: normalizeAvatarUrl(source.avatarUrl)
  };
}

function toPlayerSummary(player) {
  const isBot = player?.isBot === true;
  const profile = sanitizePlayerProfile(player);
  return {
    name: typeof player?.name === 'string' ? player.name : 'Jogador',
    isBot,
    online: player?.online !== false,
    nickname: profile.nickname,
    avatar: isBot ? '🤖' : profile.avatar,
    avatarUrl: isBot ? null : profile.avatarUrl
  };
}

module.exports = {
  normalizeAvatarUrl,
  sanitizePlayerProfile,
  toPlayerSummary
};

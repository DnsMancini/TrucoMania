const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const authSource = fs.readFileSync(path.join(root, 'client/auth/auth.js'), 'utf8');
const socketAuthSource = fs.readFileSync(path.join(root, 'client/socket-auth.js'), 'utf8');

test('login chooses Firebase persistence from the remember-me control', () => {
  assert.match(authSource, /rememberMe\s*\?\s*firebase\.auth\.Auth\.Persistence\.LOCAL\s*:\s*firebase\.auth\.Auth\.Persistence\.SESSION/);
  assert.match(authSource, /await auth\.setPersistence\(persistence\)/);
});

test('logout signs out Firebase and clears the in-memory player profile', () => {
  const logoutBody = authSource.match(/async function logout\(\) \{([\s\S]*?)\n\}/)?.[1] || '';
  assert.match(logoutBody, /await auth\.signOut\(\)/);
  assert.match(logoutBody, /currentUserData\s*=\s*null/);
  assert.match(logoutBody, /authFlowStarted\s*=\s*false/);
});

test('Firebase sign-out disconnects the authenticated Socket.IO session', () => {
  assert.match(socketAuthSource, /authInstance\.onAuthStateChanged\(\(user\) =>/);
  assert.match(socketAuthSource, /if \(socket\.connected\) socket\.disconnect\(\)/);
  assert.match(socketAuthSource, /truco-auth-required/);
  assert.match(socketAuthSource, /socket\.__trucoManiaAuthenticated\s*=\s*false/);
});

test('updated Firebase ID token or account identity renews Socket.IO auth through a new connection', () => {
  assert.match(socketAuthSource, /socket\.connected && socket\.__trucoManiaAuthenticated/);
  assert.match(socketAuthSource, /socket\.disconnect\(\);\s*socket\.connect\(\)/);
  assert.doesNotMatch(socketAuthSource, /__trucoOriginalEmit\('authenticate',[^;]*\);\s*__trucoOriginalEmit\('authenticate'/);
});

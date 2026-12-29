const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const source = fs.readFileSync(require.resolve('../client/socket-auth.js'), 'utf8');

test('renovação de token da mesma UID não reinicia o Socket.IO', () => {
  assert.match(source, /socket\.__trucoManiaAuthenticated\s*&&\s*socket\.__trucoAuthUid\s*===\s*user\.uid/);
  const listenerStart = source.indexOf("authInstance.onIdTokenChanged(async (user) => {");
  const listenerEnd = source.indexOf("\n    });", listenerStart);
  const listener = source.slice(listenerStart, listenerEnd);
  assert.match(listener, /socket\.disconnect\(\);\s*socket\.connect\(\);/);
  assert.match(listener, /socket\.__trucoAuthUid\s*!==\s*user\.uid/);
  assert.match(listener, /socket\.__trucoAuthUid\s*===\s*user\.uid/);
  assert.match(listener, /if \(authStateObserverRegistered\) return/);
});

test('sessão Firebase ainda em restauração não descarta eventos protegidos', () => {
  assert.match(source, /Aguardando restauração da sessão Firebase/);
  assert.match(source, /if \(ok === null\) return false;/);
  assert.match(source, /onIdTokenChanged/);
});


test('fila protegida só é liberada pelo callback de autenticação confirmado', () => {
  assert.match(source, /completeAuthentication\(socket, 'conexão'\)/);
  assert.doesNotMatch(source, /socket\.on\('authenticated'/);
  assert.match(source, /socket\.__trucoManiaAuthenticated = ok;\s*flushQueue\(socket, ok\)/);
});

test('prazo da fila cobre as duas tentativas limitadas de autenticação', () => {
  assert.ok(source.includes("finish({ error: 'Tempo limite ao autenticar o socket.' }), 10000"));
  assert.ok(source.includes("}, 22000);"));
});

test('rejeição de autenticação pelo servidor encaminha o usuário ao login', () => {
  assert.match(source, /socket\.on\('authError',[\s\S]*?truco-auth-required/);
  assert.match(source, /reason: 'socket-auth-rejected'/);
});

test('estado nulo inicial do token não encerra a sessão antes da confirmação do estado Firebase', () => {
  assert.match(source, /authStateInitialized/);
  assert.match(source, /Ignorando estado nulo inicial até confirmar a restauração Firebase/);
  assert.match(source, /authInstance\.onAuthStateChanged/);
  assert.match(source, /const resolvedUser = user \|\| activeUser \|\| null/);
  assert.match(source, /if \(!socket\.connected\)[\s\S]*?socket\.connect\(\)/);
});

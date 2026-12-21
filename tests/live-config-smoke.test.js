const test = require('node:test');
const assert = require('node:assert/strict');

const baseUrl = 'https://trucomania.onrender.com';

async function fetchWithRetry(path) {
  let lastError;
  for (let attempt = 0; attempt < 15; attempt++) {
    try {
      const response = await fetch(`${baseUrl}${path}`, {
        signal: AbortSignal.timeout(8000),
        headers: { 'cache-control': 'no-cache' }
      });
      if (response.ok) return response;
      lastError = new Error(`HTTP ${response.status} em ${path}`);
    } catch (error) {
      lastError = error;
    }
    await new Promise(resolve => setTimeout(resolve, 4000));
  }
  throw lastError || new Error(`Não foi possível acessar ${path}`);
}

test('site publicado entrega configuração Firebase e carrega antes do cliente Auth', {
  timeout: 120000
}, async () => {
  const configResponse = await fetchWithRetry('/config.js');
  const configBody = await configResponse.text();

  assert.match(configResponse.headers.get('content-type') || '', /javascript/i);
  assert.match(configBody, /window\.__TRUCOMANIA_CONFIG__/);
  assert.match(configBody, /"projectId":"trucomania-fe149"/);
  assert.match(configBody, /"apiKey":"[^"]+"/);

  const homeResponse = await fetchWithRetry('/');
  const html = await homeResponse.text();
  const configIndex = html.indexOf('<script src="/config.js"></script>');
  const firebaseIndex = html.indexOf('<script src="auth/firebase.js"></script>');

  assert.equal(homeResponse.status, 200);
  assert.ok(configIndex >= 0, 'A página inicial deve carregar /config.js');
  assert.ok(firebaseIndex > configIndex, 'A configuração deve carregar antes do Firebase Auth');
});

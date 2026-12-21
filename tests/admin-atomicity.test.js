const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const source = fs.readFileSync(require.resolve('../server/adminRoutes.js'), 'utf8');

test('ajuste de moedas grava saldo, ledger e auditoria na mesma transação', () => {
  const start = source.indexOf('async function adjustBalance');
  const end = source.indexOf("router.post('/add-coins'", start);
  const block = source.slice(start, end);

  assert.match(block, /db\.runTransaction\(async \(tx\) =>/);
  assert.match(block, /tx\.get\(playerRef\)/);
  assert.match(block, /tx\.update\(playerRef/);
  assert.match(block, /tx\.create\(transactionRef/);
  assert.match(block, /tx\.create\(auditRef/);
  assert.doesNotMatch(block, /await writeTransaction|await writeAuditLog/);
});

test('banimento e desbanimento também são atômicos com o log de auditoria', () => {
  const start = source.indexOf("router.post('/ban-user'");
  const end = source.indexOf("router.get('/transactions'", start);
  const block = source.slice(start, end);

  assert.match(block, /db\.runTransaction\(async \(tx\) =>/);
  assert.match(block, /tx\.get\(playerRef\)/);
  assert.match(block, /tx\.update\(playerRef/);
  assert.match(block, /tx\.create\(auditRef/);
});

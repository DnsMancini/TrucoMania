const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const rules = fs.readFileSync(require.resolve('../storage.rules'), 'utf8');
const firebaseConfig = JSON.parse(fs.readFileSync(require.resolve('../firebase.json'), 'utf8'));
const firebaseProject = JSON.parse(fs.readFileSync(require.resolve('../.firebaserc'), 'utf8'));

test('Storage permite ler avatares autenticados, mas impede listagem', () => {
  assert.match(rules, /allow get: if request\.auth != null/);
  assert.match(rules, /allow list: if false/);
});

test('Storage só permite upload JPEG de até 2 MB no arquivo do próprio UID', () => {
  assert.match(rules, /fileName == request\.auth\.uid \+ '\.jpg'/);
  assert.match(rules, /request\.resource\.size <= 2 \* 1024 \* 1024/);
  assert.match(rules, /request\.resource\.contentType == 'image\/jpeg'/);
  assert.match(rules, /request\.resource\.metadata\.uploadedBy == request\.auth\.uid/);
  assert.match(rules, /allow delete: if request\.auth != null/);
});

test('Firebase CLI aponta para regras versionadas e projeto correto', () => {
  assert.equal(firebaseConfig.firestore.rules, 'firestore.rules');
  assert.equal(firebaseConfig.storage.rules, 'storage.rules');
  assert.equal(firebaseProject.projects.default, 'trucomania-fe149');
});

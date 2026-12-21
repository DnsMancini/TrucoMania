const test = require('node:test');
const assert = require('node:assert/strict');

test('Firebase Admin modular exports used by the server are available', () => {
  const app = require('firebase-admin/app');
  const auth = require('firebase-admin/auth');
  const firestore = require('firebase-admin/firestore');

  assert.equal(typeof app.initializeApp, 'function');
  assert.equal(typeof app.cert, 'function');
  assert.equal(typeof app.applicationDefault, 'function');
  assert.equal(typeof auth.getAuth, 'function');
  assert.equal(typeof firestore.getFirestore, 'function');
  assert.equal(typeof firestore.FieldValue.serverTimestamp, 'function');
  assert.equal(typeof firestore.FieldValue.increment, 'function');
});

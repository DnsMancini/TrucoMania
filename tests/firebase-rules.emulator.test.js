const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {
  initializeTestEnvironment,
  assertSucceeds,
  assertFails
} = require('@firebase/rules-unit-testing');
const {
  doc,
  setDoc,
  updateDoc,
  serverTimestamp
} = require('firebase/firestore');
const {
  ref,
  uploadBytes,
  deleteObject
} = require('firebase/storage');

const projectId = process.env.FIREBASE_PROJECT_ID || 'demo-trucomania';
let env;

test.before(async () => {
  env = await initializeTestEnvironment({
    projectId,
    firestore: { rules: fs.readFileSync(path.join(__dirname, '..', 'firestore.rules'), 'utf8') },
    storage: { rules: fs.readFileSync(path.join(__dirname, '..', 'storage.rules'), 'utf8') }
  });
});

test.after(async () => {
  if (env) await env.cleanup();
});

function initialProfile(uid, email, nickname = 'Jogador Teste') {
  return {
    uid,
    email,
    nickname,
    coins: 0,
    gems: 0,
    rank: 'Iniciante',
    avatar: '',
    wins: 0,
    losses: 0,
    createdAt: serverTimestamp()
  };
}

test('Firestore aceita criação de perfil próprio com valores iniciais válidos', async () => {
  const db = env.authenticatedContext('player-a', { email: 'a@example.com' }).firestore();
  await assertSucceeds(setDoc(doc(db, 'players/player-a'), initialProfile('player-a', 'a@example.com')));
});

test('Firestore rejeita criação de perfil com saldo inicial adulterado', async () => {
  const db = env.authenticatedContext('player-b', { email: 'b@example.com' }).firestore();
  await assertFails(setDoc(doc(db, 'players/player-b'), {
    ...initialProfile('player-b', 'b@example.com'),
    coins: 5000
  }));
});

test('Firestore rejeita criação de perfil com email diferente do token', async () => {
  const db = env.authenticatedContext('player-c', { email: 'c@example.com' }).firestore();
  await assertFails(setDoc(doc(db, 'players/player-c'), initialProfile('player-c', 'other@example.com')));
});

test('Firestore permite avatar nulo quando avatarUrl válida é gravada', async () => {
  await env.withSecurityRulesDisabled(async context => {
    await setDoc(doc(context.firestore(), 'players/player-d'), {
      ...initialProfile('player-d', 'd@example.com'),
      createdAt: new Date()
    });
  });
  const db = env.authenticatedContext('player-d', { email: 'd@example.com' }).firestore();
  await assertSucceeds(updateDoc(doc(db, 'players/player-d'), {
    nickname: 'Jogador D',
    avatar: null,
    avatarUrl: 'https://example.com/avatar.jpg'
  }));
});

test('Firestore rejeita avatar nulo sem avatarUrl válida', async () => {
  await env.withSecurityRulesDisabled(async context => {
    await setDoc(doc(context.firestore(), 'players/player-e'), {
      ...initialProfile('player-e', 'e@example.com'),
      createdAt: new Date()
    });
  });
  const db = env.authenticatedContext('player-e', { email: 'e@example.com' }).firestore();
  await assertFails(updateDoc(doc(db, 'players/player-e'), {
    nickname: 'Jogador E',
    avatar: null
  }));
});

test('Firestore impede que um jogador altere o perfil de outro', async () => {
  await env.withSecurityRulesDisabled(async context => {
    await setDoc(doc(context.firestore(), 'players/owner'), {
      ...initialProfile('owner', 'owner@example.com'),
      createdAt: new Date()
    });
  });
  const db = env.authenticatedContext('intruder', { email: 'intruder@example.com' }).firestore();
  await assertFails(updateDoc(doc(db, 'players/owner'), { nickname: 'Intruso' }));
});

test('Storage aceita avatar JPEG próprio com metadado de proprietário', async () => {
  const storage = env.authenticatedContext('storage-owner').storage();
  const avatar = ref(storage, 'avatars/storage-owner.jpg');
  await assertSucceeds(uploadBytes(avatar, new Uint8Array([0xff, 0xd8, 0xff]), {
    contentType: 'image/jpeg',
    customMetadata: { uploadedBy: 'storage-owner' }
  }));
  await assertSucceeds(deleteObject(avatar));
});

test('Storage rejeita avatar enviado para caminho de outro usuário', async () => {
  const storage = env.authenticatedContext('storage-intruder').storage();
  await assertFails(uploadBytes(ref(storage, 'avatars/victim.jpg'), new Uint8Array([1]), {
    contentType: 'image/jpeg',
    customMetadata: { uploadedBy: 'storage-intruder' }
  }));
});

test('Storage rejeita tipo de conteúdo que não seja JPEG', async () => {
  const storage = env.authenticatedContext('storage-wrong-type').storage();
  await assertFails(uploadBytes(ref(storage, 'avatars/storage-wrong-type.jpg'), new Uint8Array([1]), {
    contentType: 'image/png',
    customMetadata: { uploadedBy: 'storage-wrong-type' }
  }));
});

test('Storage rejeita arquivo maior que 2 MiB', async () => {
  const storage = env.authenticatedContext('storage-too-large').storage();
  await assertFails(uploadBytes(ref(storage, 'avatars/storage-too-large.jpg'), new Uint8Array(2 * 1024 * 1024 + 1), {
    contentType: 'image/jpeg',
    customMetadata: { uploadedBy: 'storage-too-large' }
  }));
});

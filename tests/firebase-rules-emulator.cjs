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
  getDoc,
  setDoc,
  updateDoc,
  serverTimestamp
} = require('firebase/firestore');
const {
  ref,
  uploadBytes,
  deleteObject,
  getBytes,
  listAll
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


test('Firestore rejeita nickname fora do padrão permitido', async () => {
  const db = env.authenticatedContext('player-invalid-name', { email: 'badname@example.com' }).firestore();
  await assertFails(setDoc(doc(db, 'players/player-invalid-name'), initialProfile('player-invalid-name', 'badname@example.com', '!!')));
});

test('Firestore rejeita campos extras no cadastro do perfil', async () => {
  const db = env.authenticatedContext('player-extra', { email: 'extra@example.com' }).firestore();
  await assertFails(setDoc(doc(db, 'players/player-extra'), {
    ...initialProfile('player-extra', 'extra@example.com'),
    admin: true
  }));
});

test('Firestore bloqueia alteração de moedas pelo próprio cliente', async () => {
  await env.withSecurityRulesDisabled(async context => {
    await setDoc(doc(context.firestore(), 'players/player-coins'), {
      ...initialProfile('player-coins', 'coins@example.com'),
      createdAt: new Date()
    });
  });
  const db = env.authenticatedContext('player-coins', { email: 'coins@example.com' }).firestore();
  await assertFails(updateDoc(doc(db, 'players/player-coins'), { coins: 99999 }));
});

test('Storage permite leitura autenticada do avatar público individual', async () => {
  await env.withSecurityRulesDisabled(async context => {
    await uploadBytes(ref(context.storage(), 'avatars/public-avatar.jpg'), new Uint8Array([0xff, 0xd8, 0xff]), {
      contentType: 'image/jpeg',
      customMetadata: { uploadedBy: 'public-avatar' }
    });
  });
  const storage = env.authenticatedContext('viewer').storage();
  await assertSucceeds(getBytes(ref(storage, 'avatars/public-avatar.jpg'), 32));
});

test('Storage bloqueia listagem do diretório de avatares', async () => {
  const storage = env.authenticatedContext('avatar-list-user').storage();
  await assertFails(listAll(ref(storage, 'avatars')));
});

test('Storage bloqueia remoção do avatar de outro usuário', async () => {
  await env.withSecurityRulesDisabled(async context => {
    await uploadBytes(ref(context.storage(), 'avatars/delete-victim.jpg'), new Uint8Array([0xff, 0xd8, 0xff]), {
      contentType: 'image/jpeg',
      customMetadata: { uploadedBy: 'delete-victim' }
    });
  });
  const storage = env.authenticatedContext('delete-attacker').storage();
  await assertFails(deleteObject(ref(storage, 'avatars/delete-victim.jpg')));
});

test('Storage bloqueia gravação fora do diretório de avatares', async () => {
  const storage = env.authenticatedContext('other-path-user').storage();
  await assertFails(uploadBytes(ref(storage, 'uploads/other-path-user.jpg'), new Uint8Array([1]), {
    contentType: 'image/jpeg',
    customMetadata: { uploadedBy: 'other-path-user' }
  }));
});

test('documentos de papel administrativo e coleções internas não são acessíveis pelo cliente', async () => {
  const db = env.authenticatedContext('player-role-test', { email: 'role@example.com' }).firestore();

  await assertFails(setDoc(doc(db, 'users/player-role-test'), { role: 'admin' }));
  await assertFails(getDoc(doc(db, 'users/player-role-test')));
  await assertFails(setDoc(doc(db, 'transactions/fake-transaction'), { uid: 'player-role-test', amount: 999999 }));
  await assertFails(getDoc(doc(db, 'transactions/fake-transaction')));
  await assertFails(setDoc(doc(db, 'audit_logs/fake-log'), { adminUid: 'player-role-test', action: 'ban_user' }));
  await assertFails(getDoc(doc(db, 'audit_logs/fake-log')));
});

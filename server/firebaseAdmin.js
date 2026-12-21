const fs = require('fs');
const path = require('path');
const { initializeApp, cert, applicationDefault } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');
const firebaseConfig = require('../shared/firebase-config.json');

let initialized = false;
let app;

function parseServiceAccountFromEnv() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch (error) {
    console.error('[admin] FIREBASE_SERVICE_ACCOUNT_JSON inválido:', error.message);
    return null;
  }
}

function parseServiceAccountFromFile() {
  const serviceAccountPath = process.env.FIREBASE_SERVICE_ACCOUNT_PATH || '/etc/secrets/firebase-service-account.json';
  const resolvedPath = path.isAbsolute(serviceAccountPath)
    ? serviceAccountPath
    : path.join(__dirname, '..', serviceAccountPath);

  if (!fs.existsSync(resolvedPath)) {
    console.error(`[admin] Arquivo de service account não encontrado: ${resolvedPath}`);
    return null;
  }

  try {
    return JSON.parse(fs.readFileSync(resolvedPath, 'utf8'));
  } catch (error) {
    console.error('[admin] Não foi possível ler service account do arquivo:', error.message);
    return null;
  }
}

function initFirebaseAdmin() {
  if (initialized) return app;

  const credentials = parseServiceAccountFromEnv() || parseServiceAccountFromFile();
  const options = {
    credential: credentials ? cert(credentials) : applicationDefault(),
    projectId: process.env.FIREBASE_PROJECT_ID || firebaseConfig.projectId
  };

  app = initializeApp(options);
  initialized = true;
  console.log('[admin] Firebase Admin inicializado (API modular).');
  return app;
}

initFirebaseAdmin();

const auth = getAuth(app);
const db = getFirestore(app);

module.exports = {
  auth,
  db,
  FieldValue
};

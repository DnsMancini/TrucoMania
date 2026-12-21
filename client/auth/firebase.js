// =============================================
// TRUCOMANIA FIREBASE - CONFIGURAÇÃO CENTRALIZADA
// =============================================

const firebaseConfig = window.__TRUCOMANIA_CONFIG__?.firebaseConfig;

if (!firebaseConfig || !firebaseConfig.apiKey || !firebaseConfig.authDomain || !firebaseConfig.projectId || !firebaseConfig.appId) {
  console.error('[FIREBASE] Configuração pública ausente ou incompleta em /config.js');
  throw new Error('Configuração do Firebase indisponível. Atualize a página ou contate o suporte.');
}

console.log('[FIREBASE] Verificando configuração do projeto:', firebaseConfig.projectId);

// =============================================
// INICIALIZAÇÃO FIREBASE
// =============================================

let auth;
let db;
let storage;

try {
  if (!firebase.apps.length) firebase.initializeApp(firebaseConfig);

  auth = firebase.auth();
  db = firebase.firestore();
  storage = firebase.storage();

  console.log('[FIREBASE] App inicializado com sucesso');
  console.log('[FIREBASE] Modo ONLINE ativo');
} catch (e) {
  console.error('[FIREBASE] ERRO FATAL ao inicializar Firebase:', e.message);
  throw new Error('Falha na inicialização do Firebase. Verifique a configuração do projeto.');
}

// Atribuir às variáveis globais
window.auth = auth;
window.db = db;
window.storage = storage;

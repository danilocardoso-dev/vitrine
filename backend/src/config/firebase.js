const fs = require('fs');
const admin = require('firebase-admin');
const env = require('./env');

let cachedContext = null;

function loadCredentialConfig() {
  const { serviceAccountPath, projectId, storageBucket, clientEmail, privateKey } = env.firebase;

  if (fs.existsSync(serviceAccountPath)) {
    const raw = JSON.parse(fs.readFileSync(serviceAccountPath, 'utf8'));
    return {
      credential: admin.credential.cert(raw),
      projectId: projectId || raw.project_id,
      storageBucket: storageBucket || (raw.project_id ? `${raw.project_id}.firebasestorage.app` : ''),
    };
  }

  if (projectId && clientEmail && privateKey) {
    return {
      credential: admin.credential.cert({
        projectId,
        clientEmail,
        privateKey,
      }),
      projectId,
      storageBucket: storageBucket || `${projectId}.firebasestorage.app`,
    };
  }

  return null;
}

function getFirebaseContext() {
  if (cachedContext) return cachedContext;

  if (env.storageDriver === 'local') {
    cachedContext = { enabled: false, reason: 'STORAGE_DRIVER=local' };
    return cachedContext;
  }

  const credConfig = loadCredentialConfig();
  if (!credConfig) {
    if (env.storageDriver === 'firebase') {
      throw new Error(
        'STORAGE_DRIVER=firebase configurado, mas serviceAccountKey.json ou variáveis FIREBASE_PROJECT_ID/CLIENT_EMAIL/PRIVATE_KEY não foram encontradas.'
      );
    }
    cachedContext = {
      enabled: false,
      reason: 'Credenciais do Firebase não encontradas; rodando em modo local (JSON + /uploads).',
    };
    return cachedContext;
  }

  if (!admin.apps.length) {
    admin.initializeApp({
      credential: credConfig.credential,
      projectId: credConfig.projectId,
      storageBucket: credConfig.storageBucket || undefined,
    });
  }

  cachedContext = {
    enabled: true,
    admin,
    db: admin.firestore(),
    auth: admin.auth(),
    bucket: credConfig.storageBucket ? admin.storage().bucket(credConfig.storageBucket) : null,
    projectId: credConfig.projectId,
    storageBucket: credConfig.storageBucket,
    webApiKey: env.firebase.webApiKey,
  };

  return cachedContext;
}

module.exports = {
  getFirebaseContext,
};

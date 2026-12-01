const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const backendRoot = path.resolve(__dirname, '../..');

function parseOrigins(raw) {
  return String(raw || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

module.exports = {
  port: Number(process.env.PORT || 3001),
  storageDriver: (process.env.STORAGE_DRIVER || 'auto').toLowerCase(),
  publicApiUrl: (process.env.PUBLIC_API_URL || `http://localhost:${process.env.PORT || 3001}`).replace(/\/+$/, ''),
  corsOrigins: parseOrigins(process.env.CORS_ORIGIN || 'http://localhost:8000,http://localhost'),
  appJwtSecret: process.env.APP_JWT_SECRET || 'vitrine-saas-dev-secret',
  backendRoot,
  dataDir: path.join(backendRoot, 'data'),
  uploadsDir: path.join(backendRoot, 'uploads'),
  firebase: {
    serviceAccountPath: process.env.FIREBASE_SERVICE_ACCOUNT_PATH
      ? path.resolve(backendRoot, process.env.FIREBASE_SERVICE_ACCOUNT_PATH)
      : path.join(backendRoot, 'serviceAccountKey.json'),
    projectId: (process.env.FIREBASE_PROJECT_ID || '').trim(),
    storageBucket: (process.env.FIREBASE_STORAGE_BUCKET || '').trim(),
    clientEmail: (process.env.FIREBASE_CLIENT_EMAIL || '').trim(),
    privateKey: (process.env.FIREBASE_PRIVATE_KEY || '').replace(/\\n/g, '\n'),
    webApiKey: (process.env.FIREBASE_WEB_API_KEY || '').trim(),
  },
};

const env = require('./config/env');
const { getFirebaseContext } = require('./config/firebase');
const { getRepository } = require('./repositories');
const { createApp } = require('./app');
const { seedDemoIfEmpty } = require('./seed');

async function start() {
  const fb = getFirebaseContext();
  const repo = getRepository();

  if (repo.driverName === 'local') {
    await seedDemoIfEmpty();
  }

  const app = createApp();
  app.listen(env.port, () => {
    console.log(`[VitrineSaaS Backend] Rodando em ${env.publicApiUrl}`);
    console.log(`[VitrineSaaS Backend] Driver ativo: ${repo.driverName.toUpperCase()}`);
    if (!fb.enabled) {
      console.log(`[VitrineSaaS Backend] Info: ${fb.reason}`);
    } else if (!fb.webApiKey) {
      console.warn(
        '[VitrineSaaS Backend] Aviso: FIREBASE_WEB_API_KEY não definida; usando autenticação admin + JWT local.'
      );
    }
  });
}

start().catch((err) => {
  console.error('[VitrineSaaS Backend] Falha ao iniciar:', err);
  process.exit(1);
});

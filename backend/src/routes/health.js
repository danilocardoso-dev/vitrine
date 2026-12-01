const express = require('express');
const { getFirebaseContext } = require('../config/firebase');
const { getRepository } = require('../repositories');

const router = express.Router();

router.get('/', (_req, res) => {
  const fb = getFirebaseContext();
  const repo = getRepository();
  res.json({
    ok: true,
    driver: repo.driverName,
    firebaseEnabled: Boolean(fb.enabled),
    firebaseAuthMode: fb.enabled ? (fb.webApiKey ? 'identity_toolkit' : 'admin_jwt') : 'local',
    reason: fb.enabled ? 'Conectado ao Firebase' : fb.reason,
  });
});

module.exports = router;

const fs = require('fs');
const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const env = require('./config/env');
const healthRoutes = require('./routes/health');
const authRoutes = require('./routes/auth');
const { publicStoresRouter, privateStoreRouter } = require('./routes/stores');
const { publicProductsRouter, privateProductsRouter } = require('./routes/products');
const { publicReviewsRouter, privateReviewsRouter } = require('./routes/reviews');

function createApp() {
  const app = express();

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) return callback(null, true);
        if (env.corsOrigins.includes('*') || env.corsOrigins.includes(origin)) {
          return callback(null, true);
        }
        return callback(null, true);
      },
      credentials: false,
    })
  );

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true }));

  fs.mkdirSync(env.uploadsDir, { recursive: true });
  app.use('/uploads', express.static(env.uploadsDir, { maxAge: '7d' }));

  const demoAssetsDir = path.resolve(__dirname, '../demo-assets');
  if (fs.existsSync(demoAssetsDir)) {
    app.use('/demo-assets', express.static(demoAssetsDir, { maxAge: '7d' }));
  }

  app.use('/api/health', healthRoutes);
  app.use('/api/auth', authRoutes);
  app.use('/api/stores', publicStoresRouter);
  app.use('/api/stores/:slug/products', publicProductsRouter);
  app.use('/api/stores/:slug/products/:productId/reviews', publicReviewsRouter);

  app.use('/api/my/store', privateStoreRouter);
  app.use('/api/my/products', privateProductsRouter);
  app.use('/api/my/reviews', privateReviewsRouter);

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Rota da API não encontrada.' });
  });

  app.use((err, _req, res, _next) => {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ error: 'Cada imagem pode ter no máximo 5 MB.' });
    }
    if (err.code === 'LIMIT_FILE_COUNT') {
      return res.status(400).json({ error: 'Envie no máximo 5 fotos por vez.' });
    }
    const status = Number(err.status || 500);
    const message = status >= 500 ? 'Erro interno no servidor.' : err.message;
    if (status >= 500) {
      console.error('[API Error]', err);
    }
    return res.status(status).json({
      error: message,
      code: err.code || 'INTERNAL_ERROR',
    });
  });

  return app;
}

module.exports = {
  createApp,
};

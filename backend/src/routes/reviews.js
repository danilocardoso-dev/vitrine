const express = require('express');
const { getRepository } = require('../repositories');
const { requireAuth } = require('../middleware/auth');
const { createError } = require('../utils/helpers');
const { slugify } = require('../utils/slug');
const { cleanString } = require('../utils/validation');

const publicRouter = express.Router({ mergeParams: true });
const privateRouter = express.Router();

const reviewRateWindow = new Map();

function checkReviewRateLimit(key) {
  if (process.env.NODE_ENV === 'test') return;
  const now = Date.now();
  const windowMs = 60 * 1000;
  const entries = (reviewRateWindow.get(key) || []).filter((ts) => now - ts < windowMs);
  if (entries.length >= 6) {
    throw createError(429, 'Muitas avaliações enviadas em seguida. Aguarde um minuto.');
  }
  entries.push(now);
  reviewRateWindow.set(key, entries);
}

// Publica avaliação e comentário em um produto (/api/stores/:slug/products/:productId/reviews)
publicRouter.post('/', async (req, res, next) => {
  try {
    checkReviewRateLimit(`${req.ip}:${req.params.productId}`);

    const authorName = cleanString(req.body.authorName, 60);
    const rating = Number(req.body.rating);
    const comment = cleanString(req.body.comment, 600);

    if (authorName.length < 2) {
      throw createError(400, 'Informe seu nome (mínimo 2 caracteres).');
    }
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      throw createError(400, 'Escolha uma nota entre 1 e 5 estrelas.');
    }
    if (comment.length < 3) {
      throw createError(400, 'Escreva um comentário com pelo menos 3 caracteres.');
    }

    const repo = getRepository();
    const slug = slugify(req.params.slug);
    const store = await repo.getStoreBySlug(slug);
    if (!store || store.active === false) {
      throw createError(404, 'Vitrine não encontrada.', 'STORE_NOT_FOUND');
    }

    const product = await repo.getProductById(req.params.productId);
    if (!product || product.storeId !== store.id || product.active === false) {
      throw createError(404, 'Produto não encontrado.', 'PRODUCT_NOT_FOUND');
    }

    const result = await repo.createReview(store, product, {
      authorName,
      rating,
      comment,
    });
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
});

// Lista avaliações recebidas pela empresa logada
privateRouter.get('/', requireAuth, async (req, res, next) => {
  try {
    const repo = getRepository();
    const reviews = await repo.listReviewsByStore(req.auth.store.id);
    res.json({ reviews });
  } catch (err) {
    next(err);
  }
});

// Moderação: empresa pode excluir avaliação abusiva
privateRouter.delete('/:reviewId', requireAuth, async (req, res, next) => {
  try {
    const repo = getRepository();
    const result = await repo.deleteReview(req.auth.store.id, req.params.reviewId);
    res.json({ ok: true, ...result });
  } catch (err) {
    next(err);
  }
});

module.exports = {
  publicReviewsRouter: publicRouter,
  privateReviewsRouter: privateRouter,
};

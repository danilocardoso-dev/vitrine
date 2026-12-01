const express = require('express');
const { getRepository } = require('../repositories');
const { requireAuth } = require('../middleware/auth');
const { upload, validateUploadedImages } = require('../middleware/upload');
const { createError } = require('../utils/helpers');
const { slugify, isValidSlug } = require('../utils/slug');
const {
  cleanString,
  normalizeWhatsapp,
  isValidWhatsapp,
  normalizeHexColor,
  parseBoolean,
} = require('../utils/validation');

const publicRouter = express.Router();
const privateRouter = express.Router();

// Lista pública de lojas ativas para a página inicial do SaaS
publicRouter.get('/', async (_req, res, next) => {
  try {
    const repo = getRepository();
    const stores = await repo.listPublicStores({ limit: 48 });
    res.json({ stores });
  } catch (err) {
    next(err);
  }
});

// Vitrine pública de uma loja específica (/api/stores/:slug)
publicRouter.get('/:slug', async (req, res, next) => {
  try {
    const repo = getRepository();
    const slug = slugify(req.params.slug);
    const store = await repo.getStoreBySlug(slug);
    if (!store || store.active === false) {
      throw createError(404, 'Vitrine não encontrada.', 'STORE_NOT_FOUND');
    }

    const allProducts = await repo.listProductsByStore(store.id, { includeInactive: false });
    const categories = Array.from(
      new Set(allProducts.map((p) => cleanString(p.category || 'Geral', 40)).filter(Boolean))
    ).sort((a, b) => a.localeCompare(b, 'pt-BR'));

    const category = cleanString(req.query.category || '', 40);
    const search = cleanString(req.query.search || '', 80);
    const products =
      category || search
        ? await repo.listProductsByStore(store.id, {
            includeInactive: false,
            category,
            search,
          })
        : allProducts;

    res.json({ store, products, categories });
  } catch (err) {
    next(err);
  }
});

// Dados da loja logada
privateRouter.get('/', requireAuth, async (req, res) => {
  res.json({ store: req.auth.store });
});

// Atualiza configurações da loja logada
privateRouter.put('/', requireAuth, async (req, res, next) => {
  try {
    const updates = {};
    if (req.body.name !== undefined) {
      const name = cleanString(req.body.name, 80);
      if (name.length < 2) throw createError(400, 'Nome da loja deve ter pelo menos 2 caracteres.');
      updates.name = name;
    }
    if (req.body.slug !== undefined) {
      const slug = slugify(req.body.slug);
      if (!isValidSlug(slug)) {
        throw createError(400, 'Slug inválido ou reservado.');
      }
      updates.slug = slug;
    }
    if (req.body.whatsapp !== undefined) {
      const whatsapp = normalizeWhatsapp(req.body.whatsapp);
      if (!isValidWhatsapp(whatsapp)) {
        throw createError(400, 'Informe um WhatsApp válido com DDD.');
      }
      updates.whatsapp = whatsapp;
    }
    if (req.body.description !== undefined) {
      updates.description = cleanString(req.body.description, 400);
    }
    if (req.body.city !== undefined) {
      updates.city = cleanString(req.body.city, 80);
    }
    if (req.body.accentColor !== undefined) {
      updates.accentColor = normalizeHexColor(req.body.accentColor, req.auth.store.accentColor || '#16a34a');
    }
    if (req.body.active !== undefined) {
      updates.active = parseBoolean(req.body.active, true);
    }

    const repo = getRepository();
    const store = await repo.updateStore(req.auth.store.id, updates);
    res.json({ store });
  } catch (err) {
    next(err);
  }
});

// Upload de logo ou banner da loja
privateRouter.post('/media', requireAuth, upload.single('file'), async (req, res, next) => {
  try {
    const kind = req.body.kind === 'banner' ? 'banner' : 'logo';
    if (!req.file) {
      throw createError(400, 'Envie uma imagem JPG, PNG, WEBP ou GIF.');
    }
    validateUploadedImages([req.file]);

    const repo = getRepository();
    const store = await repo.uploadStoreMedia(req.auth.store.id, kind, req.file);
    res.json({ store });
  } catch (err) {
    next(err);
  }
});

module.exports = {
  publicStoresRouter: publicRouter,
  privateStoreRouter: privateRouter,
};

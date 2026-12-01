const express = require('express');
const { getRepository } = require('../repositories');
const { requireAuth } = require('../middleware/auth');
const { upload, validateUploadedImages } = require('../middleware/upload');
const { createError } = require('../utils/helpers');
const { slugify } = require('../utils/slug');
const { cleanString, parsePriceCents, parseBoolean } = require('../utils/validation');

const publicRouter = express.Router({ mergeParams: true });
const privateRouter = express.Router();

// Detalhe público do produto com suas avaliações (/api/stores/:slug/products/:productId)
publicRouter.get('/:productId', async (req, res, next) => {
  try {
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

    const reviews = await repo.listReviewsByProduct(product.id);
    res.json({ store, product, reviews });
  } catch (err) {
    next(err);
  }
});

// Lista produtos da empresa logada (inclui inativos)
privateRouter.get('/', requireAuth, async (req, res, next) => {
  try {
    const repo = getRepository();
    const products = await repo.listProductsByStore(req.auth.store.id, {
      includeInactive: true,
      category: cleanString(req.query.category || '', 40),
      search: cleanString(req.query.search || '', 80),
    });
    const categories = Array.from(
      new Set(products.map((p) => cleanString(p.category || 'Geral', 40)).filter(Boolean))
    ).sort((a, b) => a.localeCompare(b, 'pt-BR'));

    res.json({ products, categories });
  } catch (err) {
    next(err);
  }
});

// Detalhe de um produto da empresa logada
privateRouter.get('/:productId', requireAuth, async (req, res, next) => {
  try {
    const repo = getRepository();
    const product = await repo.getProductById(req.params.productId);
    if (!product || product.storeId !== req.auth.store.id) {
      throw createError(404, 'Produto não encontrado.', 'PRODUCT_NOT_FOUND');
    }
    res.json({ product });
  } catch (err) {
    next(err);
  }
});

function extractProductPayload(body, isCreate) {
  const data = {};

  if (isCreate || body.name !== undefined) {
    const name = cleanString(body.name, 100);
    if (name.length < 2) {
      throw createError(400, 'O nome do produto deve ter pelo menos 2 caracteres.');
    }
    data.name = name;
  }

  if (isCreate || body.price !== undefined || body.priceCents !== undefined) {
    let priceCents = null;
    if (body.priceCents !== undefined && body.priceCents !== '') {
      const n = Number(body.priceCents);
      priceCents = Number.isInteger(n) && n >= 0 ? n : null;
    } else {
      priceCents = parsePriceCents(body.price);
    }
    if (priceCents === null) {
      throw createError(400, 'Informe um preço válido (ex: 49,90).');
    }
    data.priceCents = priceCents;
  }

  if (isCreate || body.description !== undefined) {
    data.description = cleanString(body.description || '', 1500);
  }

  if (isCreate || body.category !== undefined) {
    data.category = cleanString(body.category || 'Geral', 40) || 'Geral';
  }

  if (isCreate || body.active !== undefined) {
    data.active = parseBoolean(body.active, true);
  }

  if (isCreate || body.featured !== undefined) {
    data.featured = parseBoolean(body.featured, false);
  }

  return data;
}

function parseRemovePhotoIds(raw) {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw.map((v) => cleanString(v, 40)).filter(Boolean);
  return String(raw)
    .split(',')
    .map((v) => cleanString(v, 40))
    .filter(Boolean);
}

// Cria novo produto com até 5 fotos
privateRouter.post('/', requireAuth, upload.array('photos', 5), async (req, res, next) => {
  try {
    validateUploadedImages(req.files);
    const data = extractProductPayload(req.body, true);

    const repo = getRepository();
    const product = await repo.createProduct(req.auth.store, data, req.files || []);
    res.status(201).json({ product });
  } catch (err) {
    next(err);
  }
});

// Edita produto e permite remover fotos antigas / adicionar novas
privateRouter.put('/:productId', requireAuth, upload.array('photos', 5), async (req, res, next) => {
  try {
    validateUploadedImages(req.files);
    const data = extractProductPayload(req.body, false);
    const removePhotoIds = parseRemovePhotoIds(req.body.removePhotoIds);

    const repo = getRepository();
    const product = await repo.updateProduct(
      req.auth.store,
      req.params.productId,
      data,
      req.files || [],
      removePhotoIds
    );
    res.json({ product });
  } catch (err) {
    next(err);
  }
});

// Remove produto
privateRouter.delete('/:productId', requireAuth, async (req, res, next) => {
  try {
    const repo = getRepository();
    await repo.deleteProduct(req.auth.store, req.params.productId);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

module.exports = {
  publicProductsRouter: publicRouter,
  privateProductsRouter: privateRouter,
};

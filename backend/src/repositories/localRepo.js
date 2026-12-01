const fs = require('fs');
const path = require('path');
const env = require('../config/env');
const { isValidSlug } = require('../utils/slug');
const {
  createError,
  generateId,
  extensionFromMime,
  calculateRatingStats,
  filterAndSortProducts,
  sanitizePublicStore,
} = require('../utils/helpers');
const { hashPassword, verifyPassword, signToken, verifySignedToken } = require('../utils/token');

function createLocalRepository() {
  const dbPath = path.join(env.dataDir, 'db.json');
  let mutex = Promise.resolve();

  function ensureStorage() {
    fs.mkdirSync(env.dataDir, { recursive: true });
    fs.mkdirSync(env.uploadsDir, { recursive: true });
    if (!fs.existsSync(dbPath)) {
      fs.writeFileSync(
        dbPath,
        JSON.stringify({ users: [], stores: [], products: [], reviews: [] }, null, 2),
        'utf8'
      );
    }
  }

  function readDb() {
    ensureStorage();
    const raw = fs.readFileSync(dbPath, 'utf8');
    const parsed = JSON.parse(raw || '{}');
    return {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      stores: Array.isArray(parsed.stores) ? parsed.stores : [],
      products: Array.isArray(parsed.products) ? parsed.products : [],
      reviews: Array.isArray(parsed.reviews) ? parsed.reviews : [],
    };
  }

  function writeDb(data) {
    ensureStorage();
    const tempPath = `${dbPath}.tmp`;
    fs.writeFileSync(tempPath, JSON.stringify(data, null, 2), 'utf8');
    fs.renameSync(tempPath, dbPath);
  }

  function withLock(fn) {
    const run = mutex.then(() => fn());
    mutex = run.catch(() => {});
    return run;
  }

  function saveUploadedFile(storeId, folder, file) {
    const ext = extensionFromMime(file.mimetype);
    const filename = `${generateId('img')}${ext}`;
    const relPath = path.posix.join('stores', storeId, folder, filename);
    const fullPath = path.join(env.uploadsDir, 'stores', storeId, folder, filename);
    fs.mkdirSync(path.dirname(fullPath), { recursive: true });
    fs.writeFileSync(fullPath, file.buffer);
    return {
      id: generateId('ph'),
      url: `${env.publicApiUrl}/uploads/${relPath}`,
      storagePath: relPath,
    };
  }

  function removeStoredFile(storagePath) {
    if (!storagePath) return;
    const resolved = path.resolve(env.uploadsDir, storagePath);
    const rootResolved = path.resolve(env.uploadsDir);
    if (!resolved.startsWith(rootResolved + path.sep)) return;
    if (fs.existsSync(resolved)) {
      try {
        fs.unlinkSync(resolved);
      } catch (_) {
        // Limpeza best-effort
      }
    }
  }

  return {
    driverName: 'local',

    async registerCompany({ email, password, name, slug, whatsapp, description, city }) {
      return withLock(() => {
        const db = readDb();
        const normalizedEmail = email.toLowerCase();

        if (!isValidSlug(slug)) {
          throw createError(400, 'Slug da loja inválido ou reservado.', 'INVALID_SLUG');
        }
        if (db.users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
          throw createError(409, 'Já existe uma conta cadastrada com este e-mail.', 'EMAIL_EXISTS');
        }
        if (db.stores.some((s) => s.slug === slug)) {
          throw createError(409, 'Este endereço de vitrine (slug) já está em uso.', 'SLUG_EXISTS');
        }

        const now = new Date().toISOString();
        const userId = generateId('usr');
        const storeId = generateId('str');

        const user = {
          uid: userId,
          email: normalizedEmail,
          passwordHash: hashPassword(password),
          createdAt: now,
        };

        const store = {
          id: storeId,
          ownerId: userId,
          ownerEmail: normalizedEmail,
          name,
          slug,
          whatsapp,
          description: description || '',
          city: city || '',
          accentColor: '#16a34a',
          logoUrl: null,
          logoPath: null,
          bannerUrl: null,
          bannerPath: null,
          active: true,
          createdAt: now,
          updatedAt: now,
        };

        db.users.push(user);
        db.stores.push(store);
        writeDb(db);

        const token = signToken({ uid: user.uid, email: user.email });
        const refreshToken = signToken({ uid: user.uid, email: user.email, type: 'refresh' }, 60 * 60 * 24 * 30);

        return {
          token,
          refreshToken,
          user: { uid: user.uid, email: user.email },
          store: sanitizePublicStore(store),
        };
      });
    },

    async loginCompany({ email, password }) {
      const db = readDb();
      const normalizedEmail = email.toLowerCase();
      const user = db.users.find((u) => u.email.toLowerCase() === normalizedEmail);
      if (!user || !verifyPassword(password, user.passwordHash)) {
        throw createError(401, 'E-mail ou senha inválidos.', 'INVALID_CREDENTIALS');
      }
      const store = db.stores.find((s) => s.ownerId === user.uid);
      if (!store) {
        throw createError(404, 'Loja não encontrada para esta conta.', 'STORE_NOT_FOUND');
      }

      const token = signToken({ uid: user.uid, email: user.email });
      const refreshToken = signToken({ uid: user.uid, email: user.email, type: 'refresh' }, 60 * 60 * 24 * 30);

      return {
        token,
        refreshToken,
        user: { uid: user.uid, email: user.email },
        store: sanitizePublicStore(store),
      };
    },

    async refreshSession({ refreshToken }) {
      const payload = verifySignedToken(refreshToken);
      if (payload.type !== 'refresh') {
        throw createError(401, 'Refresh token inválido.', 'INVALID_TOKEN');
      }
      const token = signToken({ uid: payload.uid, email: payload.email });
      const nextRefresh = signToken({ uid: payload.uid, email: payload.email, type: 'refresh' }, 60 * 60 * 24 * 30);
      return { token, refreshToken: nextRefresh };
    },

    async verifyToken(token) {
      const decoded = verifySignedToken(token);
      return { uid: decoded.uid, email: decoded.email };
    },

    async listPublicStores({ limit = 24 } = {}) {
      const db = readDb();
      const countsByStore = new Map();
      for (const product of db.products) {
        if (product.active === false) continue;
        countsByStore.set(product.storeId, (countsByStore.get(product.storeId) || 0) + 1);
      }
      return db.stores
        .filter((s) => s.active !== false)
        .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
        .slice(0, limit)
        .map((s) => sanitizePublicStore(s, { productCount: countsByStore.get(s.id) || 0 }));
    },

    async getStoreBySlug(slug) {
      const db = readDb();
      const store = db.stores.find((s) => s.slug === slug);
      return sanitizePublicStore(store);
    },

    async getStoreByOwnerId(ownerId) {
      const db = readDb();
      const store = db.stores.find((s) => s.ownerId === ownerId);
      return sanitizePublicStore(store);
    },

    async updateStore(storeId, updates) {
      return withLock(() => {
        const db = readDb();
        const index = db.stores.findIndex((s) => s.id === storeId);
        if (index === -1) throw createError(404, 'Loja não encontrada.', 'NOT_FOUND');

        const current = db.stores[index];
        if (updates.slug && updates.slug !== current.slug) {
          if (!isValidSlug(updates.slug)) {
            throw createError(400, 'Slug inválido ou reservado.', 'INVALID_SLUG');
          }
          if (db.stores.some((s) => s.slug === updates.slug && s.id !== storeId)) {
            throw createError(409, 'Este slug já está em uso por outra loja.', 'SLUG_EXISTS');
          }
          for (const product of db.products) {
            if (product.storeId === storeId) {
              product.storeSlug = updates.slug;
            }
          }
        }

        const next = {
          ...current,
          ...updates,
          updatedAt: new Date().toISOString(),
        };
        db.stores[index] = next;
        writeDb(db);
        return sanitizePublicStore(next);
      });
    },

    async uploadStoreMedia(storeId, kind, file) {
      return withLock(() => {
        const db = readDb();
        const index = db.stores.findIndex((s) => s.id === storeId);
        if (index === -1) throw createError(404, 'Loja não encontrada.', 'NOT_FOUND');

        const current = db.stores[index];
        const uploaded = saveUploadedFile(storeId, 'brand', file);
        const pathKey = kind === 'banner' ? 'bannerPath' : 'logoPath';
        const urlKey = kind === 'banner' ? 'bannerUrl' : 'logoUrl';

        if (current[pathKey]) {
          removeStoredFile(current[pathKey]);
        }

        const next = {
          ...current,
          [urlKey]: uploaded.url,
          [pathKey]: uploaded.storagePath,
          updatedAt: new Date().toISOString(),
        };
        db.stores[index] = next;
        writeDb(db);
        return sanitizePublicStore(next);
      });
    },

    async listProductsByStore(storeId, filters = {}) {
      const db = readDb();
      const storeProducts = db.products.filter((p) => p.storeId === storeId);
      return filterAndSortProducts(storeProducts, filters);
    },

    async getProductById(productId) {
      const db = readDb();
      return db.products.find((p) => p.id === productId) || null;
    },

    async createProduct(store, data, files = []) {
      return withLock(() => {
        const db = readDb();
        const productId = generateId('prd');
        const photos = files.slice(0, 5).map((file) => saveUploadedFile(store.id, productId, file));
        const now = new Date().toISOString();

        const product = {
          id: productId,
          storeId: store.id,
          storeSlug: store.slug,
          name: data.name,
          description: data.description || '',
          priceCents: data.priceCents,
          category: data.category || 'Geral',
          photos,
          active: data.active !== false,
          featured: Boolean(data.featured),
          ratingAvg: 0,
          ratingCount: 0,
          createdAt: now,
          updatedAt: now,
        };

        db.products.push(product);
        writeDb(db);
        return product;
      });
    },

    async updateProduct(store, productId, data, files = [], removePhotoIds = []) {
      return withLock(() => {
        const db = readDb();
        const index = db.products.findIndex((p) => p.id === productId);
        if (index === -1) throw createError(404, 'Produto não encontrado.', 'NOT_FOUND');

        const existing = db.products[index];
        if (existing.storeId !== store.id) {
          throw createError(403, 'Sem permissão para alterar este produto.', 'FORBIDDEN');
        }

        const removeSet = new Set(removePhotoIds || []);
        const keptPhotos = [];
        for (const photo of existing.photos || []) {
          if (removeSet.has(photo.id)) {
            removeStoredFile(photo.storagePath);
          } else {
            keptPhotos.push(photo);
          }
        }

        const availableSlots = Math.max(0, 5 - keptPhotos.length);
        const addedPhotos = files
          .slice(0, availableSlots)
          .map((file) => saveUploadedFile(store.id, productId, file));

        const updated = {
          ...existing,
          name: data.name ?? existing.name,
          description: data.description ?? existing.description,
          priceCents: data.priceCents ?? existing.priceCents,
          category: data.category ?? existing.category,
          active: data.active !== undefined ? Boolean(data.active) : existing.active,
          featured: data.featured !== undefined ? Boolean(data.featured) : existing.featured,
          photos: [...keptPhotos, ...addedPhotos],
          updatedAt: new Date().toISOString(),
        };

        db.products[index] = updated;
        writeDb(db);
        return updated;
      });
    },

    async deleteProduct(store, productId) {
      return withLock(() => {
        const db = readDb();
        const index = db.products.findIndex((p) => p.id === productId);
        if (index === -1) throw createError(404, 'Produto não encontrado.', 'NOT_FOUND');

        const existing = db.products[index];
        if (existing.storeId !== store.id) {
          throw createError(403, 'Sem permissão para excluir este produto.', 'FORBIDDEN');
        }

        for (const photo of existing.photos || []) {
          removeStoredFile(photo.storagePath);
        }

        db.products.splice(index, 1);
        db.reviews = db.reviews.filter((r) => r.productId !== productId);
        writeDb(db);
      });
    },

    async listReviewsByProduct(productId) {
      const db = readDb();
      return db.reviews
        .filter((r) => r.productId === productId)
        .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
    },

    async listReviewsByStore(storeId) {
      const db = readDb();
      const productMap = new Map(db.products.map((p) => [p.id, p]));
      return db.reviews
        .filter((r) => r.storeId === storeId)
        .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
        .map((r) => ({
          ...r,
          productName: productMap.get(r.productId)?.name || 'Produto removido',
        }));
    },

    async createReview(store, product, { authorName, rating, comment }) {
      return withLock(() => {
        const db = readDb();
        const pIndex = db.products.findIndex((p) => p.id === product.id && p.storeId === store.id);
        if (pIndex === -1) throw createError(404, 'Produto não encontrado.', 'NOT_FOUND');

        const review = {
          id: generateId('rev'),
          storeId: store.id,
          productId: product.id,
          authorName,
          rating,
          comment,
          createdAt: new Date().toISOString(),
        };

        db.reviews.push(review);
        const productReviews = db.reviews.filter((r) => r.productId === product.id);
        const stats = calculateRatingStats(productReviews);

        db.products[pIndex] = {
          ...db.products[pIndex],
          ...stats,
          updatedAt: new Date().toISOString(),
        };
        writeDb(db);

        return { review, product: db.products[pIndex] };
      });
    },

    async deleteReview(storeId, reviewId) {
      return withLock(() => {
        const db = readDb();
        const rIndex = db.reviews.findIndex((r) => r.id === reviewId);
        if (rIndex === -1) throw createError(404, 'Avaliação não encontrada.', 'NOT_FOUND');

        const review = db.reviews[rIndex];
        if (review.storeId !== storeId) {
          throw createError(403, 'Sem permissão para remover esta avaliação.', 'FORBIDDEN');
        }

        db.reviews.splice(rIndex, 1);

        let updatedProduct = null;
        const pIndex = db.products.findIndex((p) => p.id === review.productId);
        if (pIndex !== -1) {
          const productReviews = db.reviews.filter((r) => r.productId === review.productId);
          const stats = calculateRatingStats(productReviews);
          db.products[pIndex] = {
            ...db.products[pIndex],
            ...stats,
            updatedAt: new Date().toISOString(),
          };
          updatedProduct = db.products[pIndex];
        }

        writeDb(db);
        return { product: updatedProduct };
      });
    },
  };
}

module.exports = {
  createLocalRepository,
};

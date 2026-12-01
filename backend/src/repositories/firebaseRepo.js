const crypto = require('crypto');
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

function createFirebaseRepository(ctx) {
  const { db, auth, bucket, webApiKey } = ctx;

  const storesCol = db.collection('stores');
  const productsCol = db.collection('products');
  const reviewsCol = db.collection('reviews');
  const usersCol = db.collection('users');

  async function callIdentityToolkit(endpoint, payload) {
    const res = await fetch(`https://identitytoolkit.googleapis.com/v1/${endpoint}?key=${encodeURIComponent(webApiKey)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      const code = data?.error?.message || 'FIREBASE_AUTH_ERROR';
      if (code.includes('EMAIL_EXISTS')) {
        throw createError(409, 'Já existe uma conta cadastrada com este e-mail.', 'EMAIL_EXISTS');
      }
      if (code.includes('INVALID_LOGIN_CREDENTIALS') || code.includes('INVALID_PASSWORD') || code.includes('EMAIL_NOT_FOUND')) {
        throw createError(401, 'E-mail ou senha inválidos.', 'INVALID_CREDENTIALS');
      }
      if (code.includes('WEAK_PASSWORD')) {
        throw createError(400, 'A senha precisa ter pelo menos 6 caracteres.', 'WEAK_PASSWORD');
      }
      throw createError(400, `Erro de autenticação Firebase: ${code}`, code);
    }
    return data;
  }

  async function uploadBufferToStorage(storagePath, file) {
    if (!bucket) {
      throw createError(
        500,
        'Firebase Storage Bucket não configurado. Defina FIREBASE_STORAGE_BUCKET no .env.',
        'STORAGE_NOT_CONFIGURED'
      );
    }
    const token = crypto.randomUUID();
    const gcsFile = bucket.file(storagePath);
    await gcsFile.save(file.buffer, {
      resumable: false,
      metadata: {
        contentType: file.mimetype,
        metadata: {
          firebaseStorageDownloadTokens: token,
        },
      },
    });
    const encodedPath = encodeURIComponent(storagePath);
    const url = `https://firebasestorage.googleapis.com/v0/b/${bucket.name}/o/${encodedPath}?alt=media&token=${token}`;
    return {
      id: generateId('ph'),
      url,
      storagePath,
    };
  }

  async function deleteFromStorage(storagePath) {
    if (!bucket || !storagePath) return;
    try {
      await bucket.file(storagePath).delete({ ignoreNotFound: true });
    } catch (_) {
      // Limpeza best-effort
    }
  }

  async function getStoreDocByOwnerId(ownerId) {
    const snap = await storesCol.where('ownerId', '==', ownerId).limit(1).get();
    if (snap.empty) return null;
    const doc = snap.docs[0];
    return { id: doc.id, ...doc.data() };
  }

  async function getStoreDocBySlug(slug) {
    const snap = await storesCol.where('slug', '==', slug).limit(1).get();
    if (snap.empty) return null;
    const doc = snap.docs[0];
    return { id: doc.id, ...doc.data() };
  }

  return {
    driverName: 'firebase',

    async registerCompany({ email, password, name, slug, whatsapp, description, city }) {
      const normalizedEmail = email.toLowerCase();
      if (!isValidSlug(slug)) {
        throw createError(400, 'Slug da loja inválido ou reservado.', 'INVALID_SLUG');
      }

      const slugExists = await storesCol.where('slug', '==', slug).limit(1).get();
      if (!slugExists.empty) {
        throw createError(409, 'Este endereço de vitrine (slug) já está em uso.', 'SLUG_EXISTS');
      }

      let uid;
      let token;
      let refreshToken;
      let createdAuthUser = false;

      try {
        if (webApiKey) {
          const authData = await callIdentityToolkit('accounts:signUp', {
            email: normalizedEmail,
            password,
            returnSecureToken: true,
          });
          uid = authData.localId;
          token = authData.idToken;
          refreshToken = authData.refreshToken;
          createdAuthUser = true;
        } else {
          const existingUsers = await usersCol.where('email', '==', normalizedEmail).limit(1).get();
          if (!existingUsers.empty) {
            throw createError(409, 'Já existe uma conta cadastrada com este e-mail.', 'EMAIL_EXISTS');
          }
          const userRecord = await auth.createUser({ email: normalizedEmail, password, displayName: name });
          uid = userRecord.uid;
          createdAuthUser = true;
          await usersCol.doc(uid).set({
            uid,
            email: normalizedEmail,
            passwordHash: hashPassword(password),
            createdAt: new Date().toISOString(),
          });
          token = signToken({ uid, email: normalizedEmail });
          refreshToken = signToken({ uid, email: normalizedEmail, type: 'refresh' }, 60 * 60 * 24 * 30);
        }

        const now = new Date().toISOString();
        const storeRef = storesCol.doc();
        const store = {
          id: storeRef.id,
          ownerId: uid,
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

        await storeRef.set(store);
        return {
          token,
          refreshToken,
          user: { uid, email: normalizedEmail },
          store: sanitizePublicStore(store),
        };
      } catch (err) {
        if (createdAuthUser && uid) {
          try {
            await auth.deleteUser(uid);
          } catch (_) {}
        }
        if (err.code === 'auth/email-already-exists') {
          throw createError(409, 'Já existe uma conta cadastrada com este e-mail.', 'EMAIL_EXISTS');
        }
        throw err;
      }
    },

    async loginCompany({ email, password }) {
      const normalizedEmail = email.toLowerCase();
      let uid;
      let token;
      let refreshToken;

      if (webApiKey) {
        const authData = await callIdentityToolkit('accounts:signInWithPassword', {
          email: normalizedEmail,
          password,
          returnSecureToken: true,
        });
        uid = authData.localId;
        token = authData.idToken;
        refreshToken = authData.refreshToken;
      } else {
        const snap = await usersCol.where('email', '==', normalizedEmail).limit(1).get();
        if (snap.empty) {
          throw createError(401, 'E-mail ou senha inválidos.', 'INVALID_CREDENTIALS');
        }
        const userDoc = snap.docs[0].data();
        if (!verifyPassword(password, userDoc.passwordHash)) {
          throw createError(401, 'E-mail ou senha inválidos.', 'INVALID_CREDENTIALS');
        }
        uid = userDoc.uid;
        token = signToken({ uid, email: normalizedEmail });
        refreshToken = signToken({ uid, email: normalizedEmail, type: 'refresh' }, 60 * 60 * 24 * 30);
      }

      const store = await getStoreDocByOwnerId(uid);
      if (!store) {
        throw createError(404, 'Loja não encontrada para esta conta.', 'STORE_NOT_FOUND');
      }

      return {
        token,
        refreshToken,
        user: { uid, email: normalizedEmail },
        store: sanitizePublicStore(store),
      };
    },

    async refreshSession({ refreshToken }) {
      if (webApiKey) {
        const res = await fetch(`https://securetoken.googleapis.com/v1/token?key=${encodeURIComponent(webApiKey)}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({
            grant_type: 'refresh_token',
            refresh_token: refreshToken,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw createError(401, 'Sessão expirada. Faça login novamente.', 'INVALID_TOKEN');
        }
        return {
          token: data.id_token,
          refreshToken: data.refresh_token,
        };
      }

      const payload = verifySignedToken(refreshToken);
      if (payload.type !== 'refresh') {
        throw createError(401, 'Refresh token inválido.', 'INVALID_TOKEN');
      }
      return {
        token: signToken({ uid: payload.uid, email: payload.email }),
        refreshToken: signToken({ uid: payload.uid, email: payload.email, type: 'refresh' }, 60 * 60 * 24 * 30),
      };
    },

    async verifyToken(token) {
      if (webApiKey) {
        const decoded = await auth.verifyIdToken(token);
        return { uid: decoded.uid, email: decoded.email || '' };
      }
      const decoded = verifySignedToken(token);
      return { uid: decoded.uid, email: decoded.email || '' };
    },

    async listPublicStores({ limit = 24 } = {}) {
      const [storesSnap, productsSnap] = await Promise.all([
        storesCol.where('active', '==', true).get(),
        productsCol.where('active', '==', true).get(),
      ]);

      const countsByStore = new Map();
      productsSnap.forEach((doc) => {
        const storeId = doc.data().storeId;
        countsByStore.set(storeId, (countsByStore.get(storeId) || 0) + 1);
      });

      return storesSnap.docs
        .map((doc) => ({ id: doc.id, ...doc.data() }))
        .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
        .slice(0, limit)
        .map((s) => sanitizePublicStore(s, { productCount: countsByStore.get(s.id) || 0 }));
    },

    async getStoreBySlug(slug) {
      const store = await getStoreDocBySlug(slug);
      return sanitizePublicStore(store);
    },

    async getStoreByOwnerId(ownerId) {
      const store = await getStoreDocByOwnerId(ownerId);
      return sanitizePublicStore(store);
    },

    async updateStore(storeId, updates) {
      const docRef = storesCol.doc(storeId);
      const docSnap = await docRef.get();
      if (!docSnap.exists) throw createError(404, 'Loja não encontrada.', 'NOT_FOUND');

      const current = { id: docSnap.id, ...docSnap.data() };
      if (updates.slug && updates.slug !== current.slug) {
        if (!isValidSlug(updates.slug)) {
          throw createError(400, 'Slug inválido ou reservado.', 'INVALID_SLUG');
        }
        const conflict = await storesCol.where('slug', '==', updates.slug).limit(1).get();
        if (!conflict.empty && conflict.docs[0].id !== storeId) {
          throw createError(409, 'Este slug já está em uso por outra loja.', 'SLUG_EXISTS');
        }
        const prodSnap = await productsCol.where('storeId', '==', storeId).get();
        const batch = db.batch();
        prodSnap.forEach((pDoc) => {
          batch.update(pDoc.ref, { storeSlug: updates.slug });
        });
        await batch.commit();
      }

      const next = {
        ...current,
        ...updates,
        updatedAt: new Date().toISOString(),
      };
      await docRef.set(next);
      return sanitizePublicStore(next);
    },

    async uploadStoreMedia(storeId, kind, file) {
      const docRef = storesCol.doc(storeId);
      const docSnap = await docRef.get();
      if (!docSnap.exists) throw createError(404, 'Loja não encontrada.', 'NOT_FOUND');

      const current = { id: docSnap.id, ...docSnap.data() };
      const ext = extensionFromMime(file.mimetype);
      const storagePath = `stores/${storeId}/brand/${kind}_${generateId()}${ext}`;
      const uploaded = await uploadBufferToStorage(storagePath, file);

      const pathKey = kind === 'banner' ? 'bannerPath' : 'logoPath';
      const urlKey = kind === 'banner' ? 'bannerUrl' : 'logoUrl';
      if (current[pathKey]) {
        await deleteFromStorage(current[pathKey]);
      }

      const next = {
        ...current,
        [urlKey]: uploaded.url,
        [pathKey]: uploaded.storagePath,
        updatedAt: new Date().toISOString(),
      };
      await docRef.set(next);
      return sanitizePublicStore(next);
    },

    async listProductsByStore(storeId, filters = {}) {
      const snap = await productsCol.where('storeId', '==', storeId).get();
      const items = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      return filterAndSortProducts(items, filters);
    },

    async getProductById(productId) {
      const docSnap = await productsCol.doc(productId).get();
      if (!docSnap.exists) return null;
      return { id: docSnap.id, ...docSnap.data() };
    },

    async createProduct(store, data, files = []) {
      const docRef = productsCol.doc();
      const productId = docRef.id;

      const photos = [];
      for (const file of files.slice(0, 5)) {
        const ext = extensionFromMime(file.mimetype);
        const storagePath = `stores/${store.id}/products/${productId}/${generateId('img')}${ext}`;
        photos.push(await uploadBufferToStorage(storagePath, file));
      }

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

      await docRef.set(product);
      return product;
    },

    async updateProduct(store, productId, data, files = [], removePhotoIds = []) {
      const docRef = productsCol.doc(productId);
      const docSnap = await docRef.get();
      if (!docSnap.exists) throw createError(404, 'Produto não encontrado.', 'NOT_FOUND');

      const existing = { id: docSnap.id, ...docSnap.data() };
      if (existing.storeId !== store.id) {
        throw createError(403, 'Sem permissão para alterar este produto.', 'FORBIDDEN');
      }

      const removeSet = new Set(removePhotoIds || []);
      const keptPhotos = [];
      for (const photo of existing.photos || []) {
        if (removeSet.has(photo.id)) {
          await deleteFromStorage(photo.storagePath);
        } else {
          keptPhotos.push(photo);
        }
      }

      const availableSlots = Math.max(0, 5 - keptPhotos.length);
      const addedPhotos = [];
      for (const file of files.slice(0, availableSlots)) {
        const ext = extensionFromMime(file.mimetype);
        const storagePath = `stores/${store.id}/products/${productId}/${generateId('img')}${ext}`;
        addedPhotos.push(await uploadBufferToStorage(storagePath, file));
      }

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

      await docRef.set(updated);
      return updated;
    },

    async deleteProduct(store, productId) {
      const docRef = productsCol.doc(productId);
      const docSnap = await docRef.get();
      if (!docSnap.exists) throw createError(404, 'Produto não encontrado.', 'NOT_FOUND');

      const existing = docSnap.data();
      if (existing.storeId !== store.id) {
        throw createError(403, 'Sem permissão para excluir este produto.', 'FORBIDDEN');
      }

      for (const photo of existing.photos || []) {
        await deleteFromStorage(photo.storagePath);
      }

      const revSnap = await reviewsCol.where('productId', '==', productId).get();
      const batch = db.batch();
      batch.delete(docRef);
      revSnap.forEach((rDoc) => batch.delete(rDoc.ref));
      await batch.commit();
    },

    async listReviewsByProduct(productId) {
      const snap = await reviewsCol.where('productId', '==', productId).get();
      return snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
    },

    async listReviewsByStore(storeId) {
      const [revSnap, prodSnap] = await Promise.all([
        reviewsCol.where('storeId', '==', storeId).get(),
        productsCol.where('storeId', '==', storeId).get(),
      ]);

      const productMap = new Map();
      prodSnap.forEach((d) => productMap.set(d.id, d.data().name));

      return revSnap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
        .map((r) => ({
          ...r,
          productName: productMap.get(r.productId) || 'Produto removido',
        }));
    },

    async createReview(store, product, { authorName, rating, comment }) {
      const pRef = productsCol.doc(product.id);
      const pSnap = await pRef.get();
      if (!pSnap.exists || pSnap.data().storeId !== store.id) {
        throw createError(404, 'Produto não encontrado.', 'NOT_FOUND');
      }

      const rRef = reviewsCol.doc();
      const review = {
        id: rRef.id,
        storeId: store.id,
        productId: product.id,
        authorName,
        rating,
        comment,
        createdAt: new Date().toISOString(),
      };
      await rRef.set(review);

      const allReviews = await this.listReviewsByProduct(product.id);
      const stats = calculateRatingStats(allReviews);
      const updatedProduct = {
        id: pSnap.id,
        ...pSnap.data(),
        ...stats,
        updatedAt: new Date().toISOString(),
      };
      await pRef.update({ ...stats, updatedAt: updatedProduct.updatedAt });

      return { review, product: updatedProduct };
    },

    async deleteReview(storeId, reviewId) {
      const rRef = reviewsCol.doc(reviewId);
      const rSnap = await rRef.get();
      if (!rSnap.exists) throw createError(404, 'Avaliação não encontrada.', 'NOT_FOUND');

      const review = rSnap.data();
      if (review.storeId !== storeId) {
        throw createError(403, 'Sem permissão para remover esta avaliação.', 'FORBIDDEN');
      }

      await rRef.delete();

      let updatedProduct = null;
      const pRef = productsCol.doc(review.productId);
      const pSnap = await pRef.get();
      if (pSnap.exists) {
        const remaining = await this.listReviewsByProduct(review.productId);
        const stats = calculateRatingStats(remaining);
        const updatedAt = new Date().toISOString();
        await pRef.update({ ...stats, updatedAt });
        updatedProduct = { id: pSnap.id, ...pSnap.data(), ...stats, updatedAt };
      }

      return { product: updatedProduct };
    },
  };
}

module.exports = {
  createFirebaseRepository,
};

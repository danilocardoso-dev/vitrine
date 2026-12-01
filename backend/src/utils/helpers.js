const crypto = require('crypto');

function createError(status, message, code = 'BAD_REQUEST') {
  const err = new Error(message);
  err.status = status;
  err.code = code;
  return err;
}

function generateId(prefix = '') {
  const id = crypto.randomUUID().replace(/-/g, '').slice(0, 16);
  return prefix ? `${prefix}_${id}` : id;
}

function extensionFromMime(mimeType) {
  switch (mimeType) {
    case 'image/jpeg':
      return '.jpg';
    case 'image/png':
      return '.png';
    case 'image/webp':
      return '.webp';
    case 'image/gif':
      return '.gif';
    default:
      return '.jpg';
  }
}

function calculateRatingStats(reviews) {
  if (!reviews.length) {
    return { ratingAvg: 0, ratingCount: 0 };
  }
  const sum = reviews.reduce((acc, item) => acc + Number(item.rating || 0), 0);
  return {
    ratingAvg: Math.round((sum / reviews.length) * 10) / 10,
    ratingCount: reviews.length,
  };
}

function filterAndSortProducts(products, { includeInactive = false, category = '', search = '' } = {}) {
  const normalizedCategory = String(category || '').trim().toLowerCase();
  const normalizedSearch = String(search || '').trim().toLowerCase();

  return products
    .filter((product) => {
      if (!includeInactive && product.active === false) return false;
      if (normalizedCategory && String(product.category || '').trim().toLowerCase() !== normalizedCategory) {
        return false;
      }
      if (normalizedSearch) {
        const haystack = `${product.name} ${product.description} ${product.category}`.toLowerCase();
        if (!haystack.includes(normalizedSearch)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (Boolean(b.featured) !== Boolean(a.featured)) {
        return b.featured ? 1 : -1;
      }
      return String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
    });
}

function sanitizePublicStore(store, extra = {}) {
  if (!store) return null;
  return {
    id: store.id,
    name: store.name,
    slug: store.slug,
    whatsapp: store.whatsapp,
    description: store.description || '',
    city: store.city || '',
    accentColor: store.accentColor || '#16a34a',
    logoUrl: store.logoUrl || null,
    bannerUrl: store.bannerUrl || null,
    active: store.active !== false,
    createdAt: store.createdAt,
    updatedAt: store.updatedAt,
    ...extra,
  };
}

module.exports = {
  createError,
  generateId,
  extensionFromMime,
  calculateRatingStats,
  filterAndSortProducts,
  sanitizePublicStore,
};

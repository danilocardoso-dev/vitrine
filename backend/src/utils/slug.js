const RESERVED_SLUGS = new Set([
  'admin',
  'api',
  'app',
  'auth',
  'cadastro',
  'config',
  'dashboard',
  'entrar',
  'health',
  'home',
  'login',
  'loja',
  'lojas',
  'painel',
  'produtos',
  'register',
  'sair',
  'sobre',
  'vitrine',
]);

/**
 * Normaliza qualquer texto para slug de loja URL-safe.
 */
function slugify(input) {
  return String(input || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

function isValidSlug(slug) {
  return (
    typeof slug === 'string' &&
    /^[a-z0-9](?:[a-z0-9-]{1,46}[a-z0-9])?$/.test(slug) &&
    !RESERVED_SLUGS.has(slug)
  );
}

module.exports = {
  RESERVED_SLUGS,
  slugify,
  isValidSlug,
};

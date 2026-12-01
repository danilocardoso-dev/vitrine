const { getRepository } = require('../repositories');
const { createError } = require('../utils/helpers');

async function requireAuth(req, res, next) {
  try {
    const header = String(req.headers.authorization || '');
    if (!header.startsWith('Bearer ')) {
      throw createError(401, 'Autenticação obrigatória.', 'UNAUTHORIZED');
    }
    const token = header.slice(7).trim();
    if (!token) {
      throw createError(401, 'Token de acesso ausente.', 'UNAUTHORIZED');
    }

    const repo = getRepository();
    const user = await repo.verifyToken(token);
    const store = await repo.getStoreByOwnerId(user.uid);
    if (!store) {
      throw createError(404, 'Nenhuma loja vinculada a esta conta.', 'STORE_NOT_FOUND');
    }

    req.auth = { uid: user.uid, email: user.email, store };
    next();
  } catch (err) {
    if (!err.status) {
      err.status = 401;
      err.message = err.message || 'Sessão inválida ou expirada.';
    }
    next(err);
  }
}

module.exports = {
  requireAuth,
};

const express = require('express');
const { getRepository } = require('../repositories');
const { requireAuth } = require('../middleware/auth');
const { createError } = require('../utils/helpers');
const { slugify, isValidSlug } = require('../utils/slug');
const {
  cleanString,
  normalizeWhatsapp,
  isValidWhatsapp,
  isValidEmail,
} = require('../utils/validation');

const router = express.Router();

router.post('/register', async (req, res, next) => {
  try {
    const email = cleanString(req.body.email, 120).toLowerCase();
    const password = String(req.body.password || '');
    const name = cleanString(req.body.name, 80);
    const rawSlug = req.body.slug ? req.body.slug : name;
    const slug = slugify(rawSlug);
    const whatsapp = normalizeWhatsapp(req.body.whatsapp);
    const description = cleanString(req.body.description, 400);
    const city = cleanString(req.body.city, 80);

    if (!isValidEmail(email)) {
      throw createError(400, 'Informe um e-mail válido.');
    }
    if (password.length < 6) {
      throw createError(400, 'A senha deve ter pelo menos 6 caracteres.');
    }
    if (name.length < 2) {
      throw createError(400, 'Informe o nome da empresa/loja.');
    }
    if (!isValidSlug(slug)) {
      throw createError(400, 'O link da loja (slug) precisa ter pelo menos 3 letras/números e não pode ser reservado.');
    }
    if (!isValidWhatsapp(whatsapp)) {
      throw createError(400, 'Informe um número de WhatsApp válido com DDD (ex: 11999998888).');
    }

    const repo = getRepository();
    const result = await repo.registerCompany({
      email,
      password,
      name,
      slug,
      whatsapp,
      description,
      city,
    });

    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const email = cleanString(req.body.email, 120).toLowerCase();
    const password = String(req.body.password || '');
    if (!isValidEmail(email) || !password) {
      throw createError(400, 'Informe e-mail e senha.');
    }

    const repo = getRepository();
    const result = await repo.loginCompany({ email, password });
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.post('/refresh', async (req, res, next) => {
  try {
    const refreshToken = String(req.body.refreshToken || '').trim();
    if (!refreshToken) {
      throw createError(400, 'Refresh token é obrigatório.');
    }
    const repo = getRepository();
    const result = await repo.refreshSession({ refreshToken });
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.get('/me', requireAuth, async (req, res) => {
  res.json({
    user: { uid: req.auth.uid, email: req.auth.email },
    store: req.auth.store,
  });
});

module.exports = router;

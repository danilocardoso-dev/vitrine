const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

// Força modo local isolado em diretório temporário para os testes
const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'vitrine-test-'));
process.env.NODE_ENV = 'test';
process.env.STORAGE_DRIVER = 'local';
process.env.PORT = '0';

const env = require('../src/config/env');
env.dataDir = path.join(tempRoot, 'data');
env.uploadsDir = path.join(tempRoot, 'uploads');

const { createApp } = require('../src/app');

let server;
let baseUrl;

test.before(async () => {
  const app = createApp();
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

test.after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  fs.rmSync(tempRoot, { recursive: true, force: true });
});

async function apiJson(route, options = {}) {
  const res = await fetch(`${baseUrl}${route}`, options);
  const data = await res.json();
  return { status: res.status, data };
}

test('fluxo SaaS multiempresa: cadastro, produto com foto, vitrine, avaliação e isolamento entre lojas', async () => {
  // 1. Health check
  const health = await apiJson('/api/health');
  assert.equal(health.status, 200);
  assert.equal(health.data.driver, 'local');

  // 2. Cadastro da Empresa A
  const regA = await apiJson('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'loja-a@teste.com',
      password: 'segredo123',
      name: 'Doceria Alegria',
      slug: 'doceria-alegria',
      whatsapp: '11998887766',
      city: 'Campinas - SP',
    }),
  });
  assert.equal(regA.status, 201);
  assert.equal(regA.data.store.slug, 'doceria-alegria');
  assert.equal(regA.data.store.whatsapp, '5511998887766');
  const tokenA = regA.data.token;

  // 3. Cadastro da Empresa B
  const regB = await apiJson('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'loja-b@teste.com',
      password: 'segredo123',
      name: 'Tech Store',
      slug: 'tech-store',
      whatsapp: '21977776655',
    }),
  });
  assert.equal(regB.status, 201);
  const tokenB = regB.data.token;

  // 4. Empresa A cadastra produto com uma imagem PNG válida (1x1)
  const pngBytes = Buffer.from(
    '89504e470d0a1a0a0000000d4948445200000001000000010802000000907753de0000000c4944415408d763f8ffff3f0005fe02fea7d66f0e0000000049454e44ae426082',
    'hex'
  );
  const form = new FormData();
  form.append('name', 'Brigadeiro Gourmet Caixa 12un');
  form.append('price', '39,90');
  form.append('category', 'Doces');
  form.append('description', 'Chocolate belga meio amargo');
  form.append('featured', 'true');
  form.append('photos', new Blob([pngBytes], { type: 'image/png' }), 'brigadeiro.png');

  const createProd = await apiJson('/api/my/products', {
    method: 'POST',
    headers: { Authorization: `Bearer ${tokenA}` },
    body: form,
  });
  assert.equal(createProd.status, 201);
  assert.equal(createProd.data.product.priceCents, 3990);
  assert.equal(createProd.data.product.photos.length, 1);
  const productId = createProd.data.product.id;

  // 5. Empresa B NÃO pode editar nem deletar produto da Empresa A
  const hijackAttempt = await apiJson(`/api/my/products/${productId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${tokenB}` },
  });
  assert.equal(hijackAttempt.status, 403);

  // 6. Cliente visualiza vitrine pública da Empresa A
  const publicStore = await apiJson('/api/stores/doceria-alegria');
  assert.equal(publicStore.status, 200);
  assert.equal(publicStore.data.products.length, 1);
  assert.deepEqual(publicStore.data.categories, ['Doces']);

  // 7. Cliente envia avaliação e comentário no produto
  const reviewRes = await apiJson(`/api/stores/doceria-alegria/products/${productId}/reviews`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      authorName: 'Carla Dias',
      rating: 5,
      comment: 'Delicioso! Pedido no WhatsApp super rápido.',
    }),
  });
  assert.equal(reviewRes.status, 201);
  assert.equal(reviewRes.data.product.ratingAvg, 5);
  assert.equal(reviewRes.data.product.ratingCount, 1);
  const reviewId = reviewRes.data.review.id;

  // 8. Empresa B não pode apagar avaliação da Empresa A
  const delRevForbidden = await apiJson(`/api/my/reviews/${reviewId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${tokenB}` },
  });
  assert.equal(delRevForbidden.status, 403);

  // 9. Empresa A consegue moderar/apagar avaliação e média volta para 0
  const delRevOk = await apiJson(`/api/my/reviews/${reviewId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${tokenA}` },
  });
  assert.equal(delRevOk.status, 200);
  assert.equal(delRevOk.data.product.ratingCount, 0);
  assert.equal(delRevOk.data.product.ratingAvg, 0);
});

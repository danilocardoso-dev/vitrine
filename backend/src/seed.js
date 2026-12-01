const env = require('./config/env');
const { getRepository } = require('./repositories');
const { generateId } = require('./utils/helpers');

async function seedDemoIfEmpty() {
  const repo = getRepository();
  const existing = await repo.listPublicStores({ limit: 1 });
  if (existing.length > 0) {
    return { seeded: false, reason: 'Já existem lojas cadastradas.' };
  }

  // Cria 2 empresas de demonstração
  const cafeReg = await repo.registerCompany({
    email: 'cafe@demo.com',
    password: '123456',
    name: 'Café & Sabor Artesanal',
    slug: 'cafe-sabor',
    whatsapp: '5511999991111',
    description: 'Bolos caseiros, cafés especiais e cestas fresquinhas sob encomenda.',
    city: 'São Paulo - SP',
  });
  await repo.updateStore(cafeReg.store.id, { accentColor: '#b45309' });

  const modaReg = await repo.registerCompany({
    email: 'moda@demo.com',
    password: '123456',
    name: 'Moda Urbana Studio',
    slug: 'moda-urbana',
    whatsapp: '5521988882222',
    description: 'Básicos premium, streetwear minimalista e acessórios para o dia a dia.',
    city: 'Rio de Janeiro - RJ',
  });
  await repo.updateStore(modaReg.store.id, { accentColor: '#2563eb' });

  const bolo = await repo.createProduct(
    cafeReg.store,
    {
      name: 'Bolo de Cenoura com Calda',
      description: 'Bolo fofinho feito no dia com calda generosa de chocolate meio amargo. Serve até 10 fatias.',
      priceCents: 4890,
      category: 'Bolos',
      featured: true,
      active: true,
    },
    []
  );

  const cafe = await repo.createProduct(
    cafeReg.store,
    {
      name: 'Café Especial Torra Média 250g',
      description: 'Grãos 100% arábica selecionados da Serra da Mantiqueira. Notas de chocolate e caramelo.',
      priceCents: 3490,
      category: 'Cafés',
      featured: false,
      active: true,
    },
    []
  );

  const camiseta = await repo.createProduct(
    modaReg.store,
    {
      name: 'Camiseta Oversized Algodão',
      description: 'Modelagem ampla confortável em malha penteada 220g/m². Tamanhos P ao GG.',
      priceCents: 8990,
      category: 'Camisetas',
      featured: true,
      active: true,
    },
    []
  );

  const mochila = await repo.createProduct(
    modaReg.store,
    {
      name: 'Mochila Minimalista Impermeável',
      description: 'Ideal para trabalho ou faculdade, com bolso acolchoado para notebook até 15.6".',
      priceCents: 18900,
      category: 'Acessórios',
      featured: false,
      active: true,
    },
    []
  );

  // Vincula imagens SVG de demonstração quando rodando localmente
  if (repo.driverName === 'local') {
    const fs = require('fs');
    const path = require('path');
    const dbPath = path.join(env.dataDir, 'db.json');
    const db = JSON.parse(fs.readFileSync(dbPath, 'utf8'));
    const demoImages = {
      [bolo.id]: `${env.publicApiUrl}/demo-assets/bolo.svg`,
      [cafe.id]: `${env.publicApiUrl}/demo-assets/cafe.svg`,
      [camiseta.id]: `${env.publicApiUrl}/demo-assets/camiseta.svg`,
      [mochila.id]: `${env.publicApiUrl}/demo-assets/mochila.svg`,
    };
    for (const product of db.products) {
      if (demoImages[product.id]) {
        product.photos = [{ id: generateId('ph'), url: demoImages[product.id], storagePath: null }];
      }
    }
    fs.writeFileSync(dbPath, JSON.stringify(db, null, 2), 'utf8');
  }

  await repo.createReview(cafeReg.store, bolo, {
    authorName: 'Mariana Souza',
    rating: 5,
    comment: 'Chegou quentinho e a calda é maravilhosa! Pedi pelo WhatsApp e responderam na hora.',
  });
  await repo.createReview(cafeReg.store, cafe, {
    authorName: 'Lucas Andrade',
    rating: 5,
    comment: 'Aroma incrível, virou o café oficial aqui de casa.',
  });
  await repo.createReview(modaReg.store, camiseta, {
    authorName: 'Rafael Lima',
    rating: 4,
    comment: 'Malha bem encorpada e caimento ótimo. Recomendo conferir a tabela no WhatsApp antes.',
  });

  return { seeded: true };
}

if (require.main === module) {
  seedDemoIfEmpty()
    .then((res) => {
      console.log('[Seed]', res);
      process.exit(0);
    })
    .catch((err) => {
      console.error('[Seed Error]', err);
      process.exit(1);
    });
}

module.exports = {
  seedDemoIfEmpty,
};

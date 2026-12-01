<?php
/** @var array $stores */
/** @var array|null $health */
/** @var string|null $apiError */
?>
<section class="hero">
    <div class="container hero-grid">
        <div class="hero-copy">
            <span class="pill">SaaS Multiempresa • PHP + Node.js + Firebase</span>
            <h1>Sua vitrine online pronta em minutos, com pedidos direto no WhatsApp.</h1>
            <p class="hero-subtitle">
                Cada empresa ganha sua página exclusiva para cadastrar produtos com fotos, receber avaliações dos clientes e fechar pedidos sem comissão direto pelo WhatsApp.
            </p>
            <div class="hero-actions">
                <a class="btn btn-primary btn-lg" href="<?= e(url_for('/cadastro')) ?>">Cadastrar minha empresa</a>
                <a class="btn btn-outline btn-lg" href="#vitrines">Explorar lojas</a>
            </div>
            <?php if (!empty($health)): ?>
                <p class="status-note">
                    <span class="status-dot <?= !empty($health['firebaseEnabled']) ? 'is-firebase' : 'is-local' ?>"></span>
                    Backend online • Armazenamento:
                    <strong><?= !empty($health['firebaseEnabled']) ? 'Firebase (Firestore + Storage)' : 'Modo Local (JSON + Uploads)' ?></strong>
                </p>
            <?php elseif (!empty($apiError)): ?>
                <p class="status-note status-error"><?= e($apiError) ?></p>
            <?php endif; ?>
        </div>

        <div class="hero-card">
            <h3>Como funciona</h3>
            <ol class="steps-list">
                <li>
                    <strong>1. Crie a conta da loja</strong>
                    <span>Defina nome, link exclusivo (<code>/loja/sua-loja</code>) e número de WhatsApp.</span>
                </li>
                <li>
                    <strong>2. Suba seu catálogo</strong>
                    <span>Cadastre produtos com fotos, categorias, preços e destaques.</span>
                </li>
                <li>
                    <strong>3. Venda pelo WhatsApp</strong>
                    <span>Clientes escolhem produtos, avaliam com estrelas e enviam o pedido pronto no WhatsApp.</span>
                </li>
            </ol>
        </div>
    </div>
</section>

<section id="vitrines" class="section">
    <div class="container">
        <div class="section-head">
            <div>
                <h2>Vitrines cadastradas</h2>
                <p class="muted">Escolha uma empresa abaixo para navegar no catálogo e testar o pedido no WhatsApp.</p>
            </div>
            <a class="btn btn-outline" href="<?= e(url_for('/cadastro')) ?>">+ Nova empresa</a>
        </div>

        <?php if (empty($stores)): ?>
            <div class="empty-state">
                <h3>Nenhuma vitrine ativa ainda</h3>
                <p>Seja a primeira empresa a criar um catálogo online na plataforma.</p>
                <a class="btn btn-primary" href="<?= e(url_for('/cadastro')) ?>">Criar minha vitrine</a>
            </div>
        <?php else: ?>
            <div class="stores-grid">
                <?php foreach ($stores as $store): ?>
                    <?php
                    $storeAccent = safe_hex_color($store['accentColor'] ?? null, '#16a34a');
                    $logoUrl = media_url($store['logoUrl'] ?? null);
                    $bannerUrl = media_url($store['bannerUrl'] ?? null);
                    ?>
                    <article class="store-card" style="--store-accent: <?= e($storeAccent) ?>;">
                        <div class="store-card-banner" <?= $bannerUrl ? 'style="background-image:url(\'' . e($bannerUrl) . '\')"' : '' ?>>
                            <div class="store-card-avatar">
                                <?php if ($logoUrl): ?>
                                    <img src="<?= e($logoUrl) ?>" alt="<?= e($store['name']) ?>">
                                <?php else: ?>
                                    <span><?= e(mb_strtoupper(mb_substr($store['name'], 0, 2))) ?></span>
                                <?php endif; ?>
                            </div>
                        </div>
                        <div class="store-card-body">
                            <div class="store-card-top">
                                <h3><?= e($store['name']) ?></h3>
                                <span class="badge"><?= (int) ($store['productCount'] ?? 0) ?> produtos</span>
                            </div>
                            <?php if (!empty($store['city'])): ?>
                                <p class="store-city"><?= e($store['city']) ?></p>
                            <?php endif; ?>
                            <p class="store-desc">
                                <?= e($store['description'] ?: 'Confira os produtos disponíveis e peça pelo WhatsApp.') ?>
                            </p>
                            <div class="store-card-actions">
                                <a class="btn btn-primary btn-block" href="<?= e(url_for('/loja/' . $store['slug'])) ?>">
                                    Abrir vitrine
                                </a>
                            </div>
                        </div>
                    </article>
                <?php endforeach; ?>
            </div>
        <?php endif; ?>
    </div>
</section>

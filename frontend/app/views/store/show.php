<?php
/** @var array $store */
/** @var array $products */
/** @var array $categories */
/** @var string $activeCategory */
/** @var string $searchQuery */
$bannerUrl = media_url($store['bannerUrl'] ?? null);
$logoUrl = media_url($store['logoUrl'] ?? null);
$storePhone = preg_replace('/\D+/', '', (string) ($store['whatsapp'] ?? ''));
$storeBaseUrl = url_for('/loja/' . $store['slug']);
?>
<section class="store-hero" <?= $bannerUrl ? 'style="background-image: linear-gradient(rgba(15,23,42,.52), rgba(15,23,42,.7)), url(\'' . e($bannerUrl) . '\')"' : '' ?>>
    <div class="container store-hero-inner">
        <div class="store-identity">
            <div class="store-logo-lg">
                <?php if ($logoUrl): ?>
                    <img src="<?= e($logoUrl) ?>" alt="<?= e($store['name']) ?>">
                <?php else: ?>
                    <span><?= e(mb_strtoupper(mb_substr($store['name'], 0, 2))) ?></span>
                <?php endif; ?>
            </div>
            <div>
                <h1><?= e($store['name']) ?></h1>
                <?php if (!empty($store['description'])): ?>
                    <p class="store-hero-desc"><?= e($store['description']) ?></p>
                <?php endif; ?>
                <div class="store-meta-pills">
                    <?php if (!empty($store['city'])): ?>
                        <span class="meta-pill"><?= e($store['city']) ?></span>
                    <?php endif; ?>
                    <span class="meta-pill">WhatsApp: <?= e(format_whatsapp_display($storePhone)) ?></span>
                </div>
            </div>
        </div>

        <div class="store-hero-cta">
            <a class="btn btn-whatsapp" target="_blank" rel="noopener"
               href="https://wa.me/<?= e($storePhone) ?>?text=<?= rawurlencode('Olá, ' . $store['name'] . '! Vim pela vitrine online.') ?>">
                Falar no WhatsApp
            </a>
            <button type="button" class="btn btn-light" data-open-cart>
                Sacola (<span data-cart-count>0</span>)
            </button>
        </div>
    </div>
</section>

<section class="section" data-store-cart-root
         data-store-slug="<?= e($store['slug']) ?>"
         data-store-name="<?= e($store['name']) ?>"
         data-store-whatsapp="<?= e($storePhone) ?>">
    <div class="container">
        <div class="catalog-toolbar">
            <form method="get" action="<?= e($storeBaseUrl) ?>" class="search-form">
                <?php if ($activeCategory !== ''): ?>
                    <input type="hidden" name="categoria" value="<?= e($activeCategory) ?>">
                <?php endif; ?>
                <input type="search" name="q" value="<?= e($searchQuery) ?>" placeholder="Buscar produto no catálogo...">
                <button type="submit" class="btn btn-primary">Buscar</button>
                <?php if ($searchQuery !== '' || $activeCategory !== ''): ?>
                    <a class="btn btn-ghost" href="<?= e($storeBaseUrl) ?>">Limpar</a>
                <?php endif; ?>
            </form>

            <?php if (!empty($categories)): ?>
                <div class="category-chips">
                    <a class="chip <?= $activeCategory === '' ? 'is-active' : '' ?>"
                       href="<?= e($storeBaseUrl . ($searchQuery !== '' ? '?q=' . urlencode($searchQuery) : '')) ?>">
                        Todos
                    </a>
                    <?php foreach ($categories as $cat): ?>
                        <?php
                        $params = ['categoria' => $cat];
                        if ($searchQuery !== '') {
                            $params['q'] = $searchQuery;
                        }
                        ?>
                        <a class="chip <?= strcasecmp($activeCategory, $cat) === 0 ? 'is-active' : '' ?>"
                           href="<?= e($storeBaseUrl . '?' . http_build_query($params)) ?>">
                            <?= e($cat) ?>
                        </a>
                    <?php endforeach; ?>
                </div>
            <?php endif; ?>
        </div>

        <?php if (empty($products)): ?>
            <div class="empty-state">
                <h3>Nenhum produto encontrado</h3>
                <p>Tente limpar os filtros ou volte mais tarde para conferir novidades.</p>
            </div>
        <?php else: ?>
            <div class="products-grid">
                <?php foreach ($products as $product): ?>
                    <?php
                    $firstPhoto = !empty($product['photos'][0]['url']) ? media_url($product['photos'][0]['url']) : null;
                    $productPath = url_for('/loja/' . $store['slug'] . '/produto/' . $product['id']);
                    $scheme = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https' : 'http';
                    $productAbsoluteUrl = $scheme . '://' . ($_SERVER['HTTP_HOST'] ?? 'localhost:8000') . $productPath;
                    $waUrl = whatsapp_product_link($store, $product, $productAbsoluteUrl);
                    ?>
                    <article class="product-card">
                        <a class="product-thumb" href="<?= e($productPath) ?>">
                            <?php if ($firstPhoto): ?>
                                <img src="<?= e($firstPhoto) ?>" alt="<?= e($product['name']) ?>" loading="lazy">
                            <?php else: ?>
                                <div class="no-photo">Sem foto</div>
                            <?php endif; ?>
                            <?php if (!empty($product['featured'])): ?>
                                <span class="badge-featured">Destaque</span>
                            <?php endif; ?>
                        </a>

                        <div class="product-body">
                            <span class="product-category"><?= e($product['category'] ?? 'Geral') ?></span>
                            <h3><a href="<?= e($productPath) ?>"><?= e($product['name']) ?></a></h3>

                            <div class="product-rating-row">
                                <?= render_stars((float) ($product['ratingAvg'] ?? 0)) ?>
                                <span class="muted small">
                                    <?php if ((int) ($product['ratingCount'] ?? 0) > 0): ?>
                                        <?= number_format((float) $product['ratingAvg'], 1, ',', '.') ?> (<?= (int) $product['ratingCount'] ?>)
                                    <?php else: ?>
                                        Sem avaliações
                                    <?php endif; ?>
                                </span>
                            </div>

                            <p class="product-price"><?= e(format_brl((int) ($product['priceCents'] ?? 0))) ?></p>

                            <div class="product-actions">
                                <button type="button"
                                        class="btn btn-outline btn-sm"
                                        data-add-cart
                                        data-product-id="<?= e($product['id']) ?>"
                                        data-product-name="<?= e($product['name']) ?>"
                                        data-product-price="<?= (int) ($product['priceCents'] ?? 0) ?>"
                                        data-product-photo="<?= e($firstPhoto ?? '') ?>">
                                    + Sacola
                                </button>
                                <a class="btn btn-whatsapp btn-sm" target="_blank" rel="noopener" href="<?= e($waUrl) ?>">
                                    WhatsApp
                                </a>
                            </div>
                        </div>
                    </article>
                <?php endforeach; ?>
            </div>
        <?php endif; ?>
    </div>

    <button type="button" class="floating-cart-btn" data-open-cart hidden>
        Sacola • <span data-cart-count>0</span> itens • <span data-cart-total>R$ 0,00</span>
    </button>

    <?php require __DIR__ . '/../partials/cart_drawer.php'; ?>
</section>

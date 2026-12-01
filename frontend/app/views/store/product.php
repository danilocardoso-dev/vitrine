<?php
/** @var array $store */
/** @var array $product */
/** @var array $reviews */
$storeBaseUrl = url_for('/loja/' . $store['slug']);
$productUrl = current_full_url();
$photos = array_values(array_filter($product['photos'] ?? [], fn($p) => !empty($p['url'])));
$mainPhoto = !empty($photos[0]['url']) ? media_url($photos[0]['url']) : null;
$storePhone = preg_replace('/\D+/', '', (string) ($store['whatsapp'] ?? ''));
$waDirect = whatsapp_product_link($store, $product, $productUrl);
?>
<section class="section" data-store-cart-root
         data-store-slug="<?= e($store['slug']) ?>"
         data-store-name="<?= e($store['name']) ?>"
         data-store-whatsapp="<?= e($storePhone) ?>">
    <div class="container">
        <nav class="breadcrumb">
            <a href="<?= e($storeBaseUrl) ?>">← Voltar para <?= e($store['name']) ?></a>
            <button type="button" class="btn btn-outline btn-sm" data-open-cart>
                Sacola (<span data-cart-count>0</span>)
            </button>
        </nav>

        <div class="product-detail-grid">
            <div class="gallery-card">
                <div class="gallery-main">
                    <?php if ($mainPhoto): ?>
                        <img id="mainProductPhoto" src="<?= e($mainPhoto) ?>" alt="<?= e($product['name']) ?>">
                    <?php else: ?>
                        <div class="no-photo no-photo-lg">Produto sem foto</div>
                    <?php endif; ?>
                </div>
                <?php if (count($photos) > 1): ?>
                    <div class="gallery-thumbs">
                        <?php foreach ($photos as $idx => $photo): ?>
                            <?php $photoUrl = media_url($photo['url']); ?>
                            <button type="button" class="thumb-btn <?= $idx === 0 ? 'is-active' : '' ?>" data-gallery-thumb="<?= e($photoUrl) ?>">
                                <img src="<?= e($photoUrl) ?>" alt="Foto <?= $idx + 1 ?>">
                            </button>
                        <?php endforeach; ?>
                    </div>
                <?php endif; ?>
            </div>

            <div class="product-info-card">
                <span class="badge"><?= e($product['category'] ?? 'Geral') ?></span>
                <h1><?= e($product['name']) ?></h1>

                <div class="product-rating-row">
                    <?= render_stars((float) ($product['ratingAvg'] ?? 0)) ?>
                    <span class="muted">
                        <?php if ((int) ($product['ratingCount'] ?? 0) > 0): ?>
                            <strong><?= number_format((float) $product['ratingAvg'], 1, ',', '.') ?></strong>
                            (<?= (int) $product['ratingCount'] ?> avaliações)
                        <?php else: ?>
                            Seja o primeiro a avaliar
                        <?php endif; ?>
                    </span>
                </div>

                <div class="detail-price"><?= e(format_brl((int) ($product['priceCents'] ?? 0))) ?></div>

                <?php if (!empty($product['description'])): ?>
                    <div class="detail-desc">
                        <?= nl2br(e($product['description'])) ?>
                    </div>
                <?php endif; ?>

                <div class="detail-order-actions">
                    <a class="btn btn-whatsapp btn-lg btn-block" target="_blank" rel="noopener" href="<?= e($waDirect) ?>">
                        Pedir agora no WhatsApp
                    </a>
                    <button type="button"
                            class="btn btn-outline btn-lg btn-block"
                            data-add-cart
                            data-open-after-add="1"
                            data-product-id="<?= e($product['id']) ?>"
                            data-product-name="<?= e($product['name']) ?>"
                            data-product-price="<?= (int) ($product['priceCents'] ?? 0) ?>"
                            data-product-photo="<?= e($mainPhoto ?? '') ?>">
                        + Adicionar à sacola do pedido
                    </button>
                </div>

                <div class="store-mini-box">
                    <span>Vendido por <strong><?= e($store['name']) ?></strong></span>
                    <span class="muted small">WhatsApp: <?= e(format_whatsapp_display($storePhone)) ?></span>
                </div>
            </div>
        </div>

        <div class="reviews-layout" id="avaliacoes">
            <div class="card">
                <h2>Avaliações dos clientes (<?= count($reviews) ?>)</h2>
                <?php if (empty($reviews)): ?>
                    <p class="muted">Este produto ainda não recebeu comentários. Deixe a primeira avaliação ao lado!</p>
                <?php else: ?>
                    <div class="reviews-list">
                        <?php foreach ($reviews as $review): ?>
                            <article class="review-item">
                                <div class="review-head">
                                    <strong><?= e($review['authorName']) ?></strong>
                                    <span class="muted small"><?= e(format_date_br($review['createdAt'] ?? '')) ?></span>
                                </div>
                                <div class="review-stars"><?= render_stars((float) ($review['rating'] ?? 5)) ?></div>
                                <p><?= nl2br(e($review['comment'])) ?></p>
                            </article>
                        <?php endforeach; ?>
                    </div>
                <?php endif; ?>
            </div>

            <div class="card">
                <h3>Deixar avaliação e comentário</h3>
                <form method="post" action="<?= e($storeBaseUrl . '/produto/' . $product['id']) ?>" class="form-stack">
                    <input type="hidden" name="_csrf" value="<?= e(csrf_token()) ?>">

                    <div class="field">
                        <label for="authorName">Seu nome *</label>
                        <input id="authorName" type="text" name="authorName" required minlength="2" maxlength="60" placeholder="Ex: Maria Clara">
                    </div>

                    <div class="field">
                        <label>Sua nota *</label>
                        <div class="star-picker" role="radiogroup" aria-label="Escolha de 1 a 5 estrelas">
                            <?php for ($s = 5; $s >= 1; $s--): ?>
                                <input type="radio" id="star<?= $s ?>" name="rating" value="<?= $s ?>" <?= $s === 5 ? 'checked' : '' ?>>
                                <label for="star<?= $s ?>" title="<?= $s ?> estrelas">★</label>
                            <?php endfor; ?>
                        </div>
                    </div>

                    <div class="field">
                        <label for="comment">Comentário *</label>
                        <textarea id="comment" name="comment" rows="3" required minlength="3" maxlength="600" placeholder="Conte o que achou da qualidade, entrega ou atendimento..."></textarea>
                    </div>

                    <button type="submit" class="btn btn-primary btn-block">Publicar avaliação</button>
                </form>
            </div>
        </div>
    </div>

    <?php require __DIR__ . '/../partials/cart_drawer.php'; ?>
</section>

<?php
/** @var array $store */
/** @var array $products */
/** @var array $reviews */
$storeUrl = url_for('/loja/' . $store['slug']);
$scheme = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https' : 'http';
$storeAbsoluteUrl = $scheme . '://' . ($_SERVER['HTTP_HOST'] ?? 'localhost:8000') . $storeUrl;
$activeCount = count(array_filter($products, fn($p) => ($p['active'] ?? true) !== false));
?>
<section class="section">
    <div class="container">
        <div class="admin-header">
            <div>
                <span class="pill">Painel da empresa</span>
                <h1><?= e($store['name']) ?></h1>
                <p class="muted">
                    Link público da vitrine:
                    <a href="<?= e($storeUrl) ?>" target="_blank" rel="noopener"><?= e($storeAbsoluteUrl) ?></a>
                </p>
            </div>
            <div class="admin-actions">
                <button type="button" class="btn btn-outline" data-copy-text="<?= e($storeAbsoluteUrl) ?>">Copiar link</button>
                <a class="btn btn-outline" href="<?= e(url_for('/painel/config')) ?>">Configurar loja</a>
                <a class="btn btn-primary" href="<?= e(url_for('/painel/produtos/novo')) ?>">+ Novo produto</a>
            </div>
        </div>

        <div class="stats-grid">
            <div class="stat-card">
                <span class="muted small">Produtos no catálogo</span>
                <strong><?= count($products) ?></strong>
                <span class="small muted"><?= $activeCount ?> visíveis na vitrine</span>
            </div>
            <div class="stat-card">
                <span class="muted small">Avaliações recebidas</span>
                <strong><?= count($reviews) ?></strong>
                <span class="small muted">Comentários dos clientes</span>
            </div>
            <div class="stat-card">
                <span class="muted small">WhatsApp de pedidos</span>
                <strong><?= e(format_whatsapp_display((string) ($store['whatsapp'] ?? ''))) ?></strong>
                <span class="small muted">Destino dos pedidos</span>
            </div>
        </div>

        <div class="card admin-section">
            <div class="section-head">
                <h2>Produtos do catálogo</h2>
                <a class="btn btn-primary btn-sm" href="<?= e(url_for('/painel/produtos/novo')) ?>">+ Cadastrar produto</a>
            </div>

            <?php if (empty($products)): ?>
                <div class="empty-state">
                    <h3>Seu catálogo ainda está vazio</h3>
                    <p>Adicione o primeiro produto com fotos e preço para começar a receber pedidos no WhatsApp.</p>
                    <a class="btn btn-primary" href="<?= e(url_for('/painel/produtos/novo')) ?>">Cadastrar primeiro produto</a>
                </div>
            <?php else: ?>
                <div class="table-responsive">
                    <table class="data-table">
                        <thead>
                        <tr>
                            <th>Produto</th>
                            <th>Categoria</th>
                            <th>Preço</th>
                            <th>Avaliação</th>
                            <th>Status</th>
                            <th>Ações</th>
                        </tr>
                        </thead>
                        <tbody>
                        <?php foreach ($products as $product): ?>
                            <?php $thumb = !empty($product['photos'][0]['url']) ? media_url($product['photos'][0]['url']) : null; ?>
                            <tr>
                                <td>
                                    <div class="table-product">
                                        <?php if ($thumb): ?>
                                            <img src="<?= e($thumb) ?>" alt="<?= e($product['name']) ?>">
                                        <?php else: ?>
                                            <div class="thumb-placeholder">Sem foto</div>
                                        <?php endif; ?>
                                        <div>
                                            <strong><?= e($product['name']) ?></strong>
                                            <?php if (!empty($product['featured'])): ?>
                                                <span class="badge-inline">Destaque</span>
                                            <?php endif; ?>
                                            <div class="small muted"><?= count($product['photos'] ?? []) ?> foto(s)</div>
                                        </div>
                                    </div>
                                </td>
                                <td><?= e($product['category'] ?? 'Geral') ?></td>
                                <td><strong><?= e(format_brl((int) ($product['priceCents'] ?? 0))) ?></strong></td>
                                <td>
                                    <?php if ((int) ($product['ratingCount'] ?? 0) > 0): ?>
                                        ★ <?= number_format((float) $product['ratingAvg'], 1, ',', '.') ?> (<?= (int) $product['ratingCount'] ?>)
                                    <?php else: ?>
                                        <span class="muted">Sem nota</span>
                                    <?php endif; ?>
                                </td>
                                <td>
                                    <?php if (($product['active'] ?? true) !== false): ?>
                                        <span class="status-pill is-on">Ativo</span>
                                    <?php else: ?>
                                        <span class="status-pill is-off">Oculto</span>
                                    <?php endif; ?>
                                </td>
                                <td>
                                    <div class="row-actions">
                                        <a class="btn btn-ghost btn-sm" href="<?= e(url_for('/loja/' . $store['slug'] . '/produto/' . $product['id'])) ?>" target="_blank" rel="noopener">Ver</a>
                                        <a class="btn btn-outline btn-sm" href="<?= e(url_for('/painel/produtos/' . $product['id'] . '/editar')) ?>">Editar</a>
                                        <form method="post" action="<?= e(url_for('/painel/produtos/' . $product['id'] . '/excluir')) ?>"
                                              onsubmit="return confirm('Tem certeza que deseja excluir este produto?');">
                                            <input type="hidden" name="_csrf" value="<?= e(csrf_token()) ?>">
                                            <button type="submit" class="btn btn-danger btn-sm">Excluir</button>
                                        </form>
                                    </div>
                                </td>
                            </tr>
                        <?php endforeach; ?>
                        </tbody>
                    </table>
                </div>
            <?php endif; ?>
        </div>

        <div class="card admin-section">
            <h2>Avaliações e comentários recentes</h2>
            <?php if (empty($reviews)): ?>
                <p class="muted">Nenhum cliente avaliou produtos da loja ainda.</p>
            <?php else: ?>
                <div class="reviews-list">
                    <?php foreach ($reviews as $review): ?>
                        <article class="review-item review-admin-item">
                            <div>
                                <div class="review-head">
                                    <strong><?= e($review['authorName']) ?></strong>
                                    <span class="badge"><?= e($review['productName'] ?? 'Produto') ?></span>
                                    <span class="muted small"><?= e(format_date_br($review['createdAt'] ?? '')) ?></span>
                                </div>
                                <div class="review-stars"><?= render_stars((float) ($review['rating'] ?? 5)) ?></div>
                                <p><?= nl2br(e($review['comment'])) ?></p>
                            </div>
                            <form method="post" action="<?= e(url_for('/painel/avaliacoes/' . $review['id'] . '/excluir')) ?>"
                                  onsubmit="return confirm('Remover este comentário da vitrine?');">
                                <input type="hidden" name="_csrf" value="<?= e(csrf_token()) ?>">
                                <button type="submit" class="btn btn-ghost btn-sm">Remover</button>
                            </form>
                        </article>
                    <?php endforeach; ?>
                </div>
            <?php endif; ?>
        </div>
    </div>
</section>

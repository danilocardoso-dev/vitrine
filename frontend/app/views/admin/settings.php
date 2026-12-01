<?php
/** @var array $store */
$logoUrl = media_url($store['logoUrl'] ?? null);
$bannerUrl = media_url($store['bannerUrl'] ?? null);
?>
<section class="section">
    <div class="container form-container">
        <div class="admin-header">
            <div>
                <a class="muted small" href="<?= e(url_for('/painel')) ?>">← Voltar ao painel</a>
                <h1>Configurações da vitrine</h1>
            </div>
            <a class="btn btn-outline" href="<?= e(url_for('/loja/' . $store['slug'])) ?>" target="_blank" rel="noopener">Ver vitrine</a>
        </div>

        <div class="card admin-section">
            <h2>Dados da empresa</h2>
            <form method="post" action="<?= e(url_for('/painel/config')) ?>" class="form-stack">
                <input type="hidden" name="_csrf" value="<?= e(csrf_token()) ?>">
                <input type="hidden" name="action" value="details">

                <div class="field-row">
                    <div class="field">
                        <label for="name">Nome da empresa *</label>
                        <input id="name" type="text" name="name" required maxlength="80" value="<?= e($store['name']) ?>">
                    </div>

                    <div class="field">
                        <label for="slug">Link da loja (slug) *</label>
                        <input id="slug" type="text" name="slug" required maxlength="48" value="<?= e($store['slug']) ?>">
                    </div>
                </div>

                <div class="field-row">
                    <div class="field">
                        <label for="whatsapp">WhatsApp para pedidos *</label>
                        <input id="whatsapp" type="text" name="whatsapp" required value="<?= e($store['whatsapp']) ?>">
                        <small class="hint">Ex: 5511999998888 ou 11999998888</small>
                    </div>

                    <div class="field">
                        <label for="city">Cidade / Região</label>
                        <input id="city" type="text" name="city" maxlength="80" value="<?= e($store['city'] ?? '') ?>">
                    </div>
                </div>

                <div class="field">
                    <label for="description">Descrição da loja</label>
                    <textarea id="description" name="description" rows="3" maxlength="400"><?= e($store['description'] ?? '') ?></textarea>
                </div>

                <div class="field-row">
                    <div class="field">
                        <label for="accentColor">Cor principal da vitrine</label>
                        <input id="accentColor" type="color" name="accentColor" value="<?= e(safe_hex_color($store['accentColor'] ?? null, '#16a34a')) ?>">
                    </div>

                    <div class="field">
                        <label class="checkbox-label" style="margin-top: 1.8rem;">
                            <input type="checkbox" name="active" value="1" <?= ($store['active'] ?? true) !== false ? 'checked' : '' ?>>
                            <span>Vitrine pública ativa</span>
                        </label>
                    </div>
                </div>

                <button type="submit" class="btn btn-primary">Salvar dados da loja</button>
            </form>
        </div>

        <div class="media-grid">
            <div class="card">
                <h3>Logo da loja</h3>
                <?php if ($logoUrl): ?>
                    <img class="preview-logo" src="<?= e($logoUrl) ?>" alt="Logo atual">
                <?php else: ?>
                    <p class="muted small">Nenhum logo enviado.</p>
                <?php endif; ?>
                <form method="post" action="<?= e(url_for('/painel/config')) ?>" enctype="multipart/form-data" class="form-stack">
                    <input type="hidden" name="_csrf" value="<?= e(csrf_token()) ?>">
                    <input type="hidden" name="action" value="media">
                    <input type="hidden" name="kind" value="logo">
                    <input type="file" name="file" accept="image/jpeg,image/png,image/webp,image/gif" required>
                    <button type="submit" class="btn btn-outline">Atualizar logo</button>
                </form>
            </div>

            <div class="card">
                <h3>Banner / Capa da vitrine</h3>
                <?php if ($bannerUrl): ?>
                    <img class="preview-banner" src="<?= e($bannerUrl) ?>" alt="Banner atual">
                <?php else: ?>
                    <p class="muted small">Nenhum banner enviado.</p>
                <?php endif; ?>
                <form method="post" action="<?= e(url_for('/painel/config')) ?>" enctype="multipart/form-data" class="form-stack">
                    <input type="hidden" name="_csrf" value="<?= e(csrf_token()) ?>">
                    <input type="hidden" name="action" value="media">
                    <input type="hidden" name="kind" value="banner">
                    <input type="file" name="file" accept="image/jpeg,image/png,image/webp,image/gif" required>
                    <button type="submit" class="btn btn-outline">Atualizar banner</button>
                </form>
            </div>
        </div>
    </div>
</section>

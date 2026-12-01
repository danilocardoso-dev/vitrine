<?php
/** @var array $store */
/** @var array|null $product */
/** @var array $formData */
$isEdit = !empty($product);
$actionUrl = $isEdit
    ? url_for('/painel/produtos/' . $product['id'] . '/editar')
    : url_for('/painel/produtos/novo');
$existingPhotos = $product['photos'] ?? [];
?>
<section class="section">
    <div class="container form-container">
        <div class="admin-header">
            <div>
                <a class="muted small" href="<?= e(url_for('/painel')) ?>">← Voltar ao painel</a>
                <h1><?= $isEdit ? 'Editar produto' : 'Cadastrar novo produto' ?></h1>
            </div>
        </div>

        <div class="card">
            <form method="post" action="<?= e($actionUrl) ?>" enctype="multipart/form-data" class="form-stack">
                <input type="hidden" name="_csrf" value="<?= e(csrf_token()) ?>">

                <div class="field">
                    <label for="name">Nome do produto *</label>
                    <input id="name" type="text" name="name" required maxlength="100"
                           value="<?= e($formData['name'] ?? ($product['name'] ?? '')) ?>"
                           placeholder="Ex: Bolo de Chocolate Belga">
                </div>

                <div class="field-row">
                    <div class="field">
                        <label for="price">Preço (R$) *</label>
                        <input id="price" type="text" name="price" required
                               value="<?= e($formData['price'] ?? ($isEdit ? format_price_input((int) ($product['priceCents'] ?? 0)) : '')) ?>"
                               placeholder="49,90">
                    </div>

                    <div class="field">
                        <label for="category">Categoria *</label>
                        <input id="category" type="text" name="category" required maxlength="40"
                               value="<?= e($formData['category'] ?? ($product['category'] ?? 'Geral')) ?>"
                               placeholder="Ex: Bolos, Roupas, Eletrônicos">
                    </div>
                </div>

                <div class="field">
                    <label for="description">Descrição</label>
                    <textarea id="description" name="description" rows="4" maxlength="1500"
                              placeholder="Detalhes, tamanhos, ingredientes, prazo de entrega..."><?= e($formData['description'] ?? ($product['description'] ?? '')) ?></textarea>
                </div>

                <?php if (!empty($existingPhotos)): ?>
                    <div class="field">
                        <label>Fotos atuais (marque para remover)</label>
                        <div class="existing-photos-grid">
                            <?php foreach ($existingPhotos as $photo): ?>
                                <label class="existing-photo-item">
                                    <img src="<?= e(media_url($photo['url'])) ?>" alt="Foto do produto">
                                    <span>
                                        <input type="checkbox" name="removePhotoIds[]" value="<?= e($photo['id']) ?>">
                                        Remover
                                    </span>
                                </label>
                            <?php endforeach; ?>
                        </div>
                    </div>
                <?php endif; ?>

                <div class="field">
                    <label for="photos">Fotos do produto (até 5 imagens JPG, PNG, WEBP ou GIF)</label>
                    <input id="photos" type="file" name="photos[]" accept="image/jpeg,image/png,image/webp,image/gif" multiple data-photo-input>
                    <div class="photo-preview-grid" data-photo-preview></div>
                </div>

                <div class="checkbox-row">
                    <label class="checkbox-label">
                        <input type="checkbox" name="active" value="1"
                               <?= ($formData['active'] ?? ($product['active'] ?? true)) ? 'checked' : '' ?>>
                        <span>Produto visível na vitrine</span>
                    </label>

                    <label class="checkbox-label">
                        <input type="checkbox" name="featured" value="1"
                               <?= !empty($formData['featured'] ?? ($product['featured'] ?? false)) ? 'checked' : '' ?>>
                        <span>Destacar no topo do catálogo</span>
                    </label>
                </div>

                <div class="form-actions">
                    <a class="btn btn-ghost" href="<?= e(url_for('/painel')) ?>">Cancelar</a>
                    <button type="submit" class="btn btn-primary btn-lg">
                        <?= $isEdit ? 'Salvar alterações' : 'Publicar produto' ?>
                    </button>
                </div>
            </form>
        </div>
    </div>
</section>

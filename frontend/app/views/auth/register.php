<?php
/** @var array $formData */
?>
<section class="section">
    <div class="container auth-wrap">
        <div class="card auth-card">
            <h1>Criar vitrine da empresa</h1>
            <p class="muted">Cadastre sua loja e comece a subir seus produtos em menos de 1 minuto.</p>

            <form method="post" action="<?= e(url_for('/cadastro')) ?>" class="form-stack">
                <input type="hidden" name="_csrf" value="<?= e(csrf_token()) ?>">

                <div class="field">
                    <label for="name">Nome da empresa / loja *</label>
                    <input id="name" type="text" name="name" required maxlength="80" value="<?= e($formData['name'] ?? '') ?>" placeholder="Ex: Padaria Pão Quente" data-slug-source>
                </div>

                <div class="field">
                    <label for="slug">Link da vitrine (slug) *</label>
                    <div class="slug-preview">
                        <span>/loja/</span>
                        <input id="slug" type="text" name="slug" required maxlength="48" value="<?= e($formData['slug'] ?? '') ?>" placeholder="padaria-pao-quente" data-slug-target>
                    </div>
                    <small class="hint">Apenas letras minúsculas, números e hífens.</small>
                </div>

                <div class="field-row">
                    <div class="field">
                        <label for="whatsapp">WhatsApp para pedidos *</label>
                        <input id="whatsapp" type="text" name="whatsapp" required value="<?= e($formData['whatsapp'] ?? '') ?>" placeholder="(11) 99999-8888">
                        <small class="hint">Com DDD. Ex: 11999998888</small>
                    </div>

                    <div class="field">
                        <label for="city">Cidade / UF</label>
                        <input id="city" type="text" name="city" maxlength="80" value="<?= e($formData['city'] ?? '') ?>" placeholder="São Paulo - SP">
                    </div>
                </div>

                <div class="field">
                    <label for="description">Descrição curta da loja</label>
                    <textarea id="description" name="description" rows="2" maxlength="400" placeholder="Conte rapidamente o que vocês vendem e como entregam."><?= e($formData['description'] ?? '') ?></textarea>
                </div>

                <div class="field-row">
                    <div class="field">
                        <label for="email">E-mail de acesso *</label>
                        <input id="email" type="email" name="email" required value="<?= e($formData['email'] ?? '') ?>" placeholder="voce@empresa.com">
                    </div>

                    <div class="field">
                        <label for="password">Senha (mín. 6 caracteres) *</label>
                        <input id="password" type="password" name="password" required minlength="6" placeholder="••••••">
                    </div>
                </div>

                <button type="submit" class="btn btn-primary btn-block btn-lg">Criar minha vitrine</button>
            </form>

            <p class="auth-switch">
                Já possui uma loja? <a href="<?= e(url_for('/entrar')) ?>">Entrar no painel</a>
            </p>
        </div>
    </div>
</section>

<?php
/** @var array $formData */
/** @var bool $isLocalMode */
?>
<section class="section">
    <div class="container auth-wrap">
        <div class="card auth-card">
            <h1>Entrar no painel da loja</h1>
            <p class="muted">Acesse para gerenciar produtos, fotos, avaliações e dados do WhatsApp.</p>

            <form method="post" action="<?= e(url_for('/entrar')) ?>" class="form-stack">
                <input type="hidden" name="_csrf" value="<?= e(csrf_token()) ?>">

                <div class="field">
                    <label for="email">E-mail da empresa</label>
                    <input id="email" type="email" name="email" required value="<?= e($formData['email'] ?? '') ?>" placeholder="contato@sualoja.com">
                </div>

                <div class="field">
                    <label for="password">Senha</label>
                    <input id="password" type="password" name="password" required placeholder="Sua senha">
                </div>

                <button type="submit" class="btn btn-primary btn-block btn-lg">Entrar</button>
            </form>

            <?php if (!empty($isLocalMode)): ?>
                <div class="demo-box">
                    <strong>Contas de demonstração (modo local):</strong>
                    <ul>
                        <li><code>cafe@demo.com</code> / senha <code>123456</code></li>
                        <li><code>moda@demo.com</code> / senha <code>123456</code></li>
                    </ul>
                </div>
            <?php endif; ?>

            <p class="auth-switch">
                Ainda não tem vitrine? <a href="<?= e(url_for('/cadastro')) ?>">Cadastre sua empresa grátis</a>
            </p>
        </div>
    </div>
</section>

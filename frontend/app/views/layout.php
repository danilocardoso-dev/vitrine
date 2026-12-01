<?php
/** @var string $pageTitle */
/** @var string $content */
/** @var string|null $accentColor */
$themeAccent = safe_hex_color($accentColor ?? null, '#16a34a');
$flashes = consume_flashes();
$loggedStore = current_store();
?>
<!DOCTYPE html>
<html lang="pt-BR">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title><?= e($pageTitle ?? 'VitrineSaaS') ?></title>
    <link rel="stylesheet" href="<?= e(url_for('/assets/css/app.css')) ?>">
    <style>
        :root {
            --brand: <?= e($themeAccent) ?>;
        }
    </style>
</head>
<body>
<header class="site-header">
    <div class="container header-inner">
        <a class="brand" href="<?= e(url_for('/')) ?>">
            <span class="brand-badge">V</span>
            <span>VitrineSaaS</span>
        </a>

        <nav class="header-nav">
            <a href="<?= e(url_for('/')) ?>">Vitrines</a>
            <?php if ($loggedStore): ?>
                <a href="<?= e(url_for('/loja/' . $loggedStore['slug'])) ?>">Minha vitrine</a>
                <a class="btn btn-primary btn-sm" href="<?= e(url_for('/painel')) ?>">Painel da loja</a>
                <form action="<?= e(url_for('/sair')) ?>" method="post" class="inline-form">
                    <input type="hidden" name="_csrf" value="<?= e(csrf_token()) ?>">
                    <button type="submit" class="btn btn-ghost btn-sm">Sair</button>
                </form>
            <?php else: ?>
                <a href="<?= e(url_for('/entrar')) ?>">Entrar</a>
                <a class="btn btn-primary btn-sm" href="<?= e(url_for('/cadastro')) ?>">Criar vitrine grátis</a>
            <?php endif; ?>
        </nav>
    </div>
</header>

<main class="main-content">
    <?php if ($flashes): ?>
        <div class="container flash-stack">
            <?php foreach ($flashes as $item): ?>
                <div class="alert alert-<?= e($item['type']) ?>" role="alert">
                    <?= e($item['message']) ?>
                </div>
            <?php endforeach; ?>
        </div>
    <?php endif; ?>

    <?= $content ?>
</main>

<footer class="site-footer">
    <div class="container footer-inner">
        <p><strong>VitrineSaaS</strong> — Catálogo multiempresa com pedido direto no WhatsApp.</p>
        <p class="muted">Frontend PHP • Backend Node.js • Firebase Ready</p>
    </div>
</footer>

<script src="<?= e(url_for('/assets/js/app.js')) ?>" defer></script>
</body>
</html>

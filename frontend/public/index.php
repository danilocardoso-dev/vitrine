<?php

declare(strict_types=1);

// Permite que o servidor embutido do PHP sirva arquivos estáticos (CSS/JS/imagens) diretamente.
if (PHP_SAPI === 'cli-server') {
    $urlPath = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
    $candidate = __DIR__ . $urlPath;
    if ($urlPath !== '/' && is_file($candidate)) {
        return false;
    }
}

require_once __DIR__ . '/../app/config.php';
require_once __DIR__ . '/../app/api_client.php';

function render_view(string $viewName, array $params = [], int $statusCode = 200): never
{
    http_response_code($statusCode);
    extract($params, EXTR_SKIP);
    ob_start();
    require __DIR__ . '/../app/views/' . $viewName . '.php';
    $content = (string) ob_get_clean();
    require __DIR__ . '/../app/views/layout.php';
    exit;
}

function render_not_found(string $message = 'Página não encontrada.'): never
{
    http_response_code(404);
    $pageTitle = '404 • VitrineSaaS';
    $content = '<section class="section"><div class="container"><div class="empty-state"><h1>404</h1><p>'
        . e($message)
        . '</p><a class="btn btn-primary" href="' . e(url_for('/')) . '">Voltar ao início</a></div></div></section>';
    require __DIR__ . '/../app/views/layout.php';
    exit;
}

function require_authenticated_store(): array
{
    if (!is_logged_in()) {
        flash('error', 'Faça login para acessar o painel da sua empresa.');
        redirect('/entrar');
    }
    $res = api_request('GET', '/api/auth/me', null, true);
    if (!$res['ok'] || empty($res['data']['store'])) {
        clear_auth_session();
        flash('error', $res['error'] ?? 'Sua sessão expirou. Entre novamente.');
        redirect('/entrar');
    }
    $_SESSION['auth_store'] = $res['data']['store'];
    return $res['data']['store'];
}

$rawPath = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
$basePath = app_base_path();
if ($basePath !== '' && str_starts_with($rawPath, $basePath)) {
    $rawPath = substr($rawPath, strlen($basePath)) ?: '/';
}
$path = '/' . trim($rawPath, '/');
if ($path !== '/') {
    $path = rtrim($path, '/');
}
$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');

// 1. Página inicial do SaaS
if ($path === '/' && $method === 'GET') {
    $healthRes = api_request('GET', '/api/health');
    $storesRes = api_request('GET', '/api/stores');

    render_view('home', [
        'pageTitle' => 'VitrineSaaS — Crie sua vitrine online com pedidos no WhatsApp',
        'stores' => $storesRes['ok'] ? ($storesRes['data']['stores'] ?? []) : [],
        'health' => $healthRes['ok'] ? $healthRes['data'] : null,
        'apiError' => !$storesRes['ok'] ? ($storesRes['error'] ?? null) : null,
    ]);
}

// 2. Login da empresa
if ($path === '/entrar') {
    if (is_logged_in() && $method === 'GET') {
        redirect('/painel');
    }
    $healthRes = api_request('GET', '/api/health');
    $isLocalMode = ($healthRes['data']['driver'] ?? '') === 'local';
    $formData = [];

    if ($method === 'POST') {
        verify_csrf();
        $email = trim((string) ($_POST['email'] ?? ''));
        $password = (string) ($_POST['password'] ?? '');
        $formData['email'] = $email;

        $res = api_request('POST', '/api/auth/login', [
            'email' => $email,
            'password' => $password,
        ]);

        if ($res['ok'] && !empty($res['data']['token'])) {
            set_auth_session($res['data']);
            flash('success', 'Bem-vindo de volta ao painel da sua vitrine!');
            redirect('/painel');
        }
        flash('error', $res['error'] ?? 'Não foi possível fazer login.');
    }

    render_view('auth/login', [
        'pageTitle' => 'Entrar • VitrineSaaS',
        'formData' => $formData,
        'isLocalMode' => $isLocalMode,
    ]);
}

// 3. Cadastro de empresa
if ($path === '/cadastro') {
    if (is_logged_in() && $method === 'GET') {
        redirect('/painel');
    }
    $formData = [];

    if ($method === 'POST') {
        verify_csrf();
        $formData = [
            'name' => trim((string) ($_POST['name'] ?? '')),
            'slug' => trim((string) ($_POST['slug'] ?? '')),
            'whatsapp' => trim((string) ($_POST['whatsapp'] ?? '')),
            'city' => trim((string) ($_POST['city'] ?? '')),
            'description' => trim((string) ($_POST['description'] ?? '')),
            'email' => trim((string) ($_POST['email'] ?? '')),
        ];

        $res = api_request('POST', '/api/auth/register', [
            ...$formData,
            'password' => (string) ($_POST['password'] ?? ''),
        ]);

        if ($res['ok'] && !empty($res['data']['token'])) {
            set_auth_session($res['data']);
            flash('success', 'Vitrine criada com sucesso! Agora cadastre seus primeiros produtos.');
            redirect('/painel');
        }
        flash('error', $res['error'] ?? 'Erro ao cadastrar empresa.');
    }

    render_view('auth/register', [
        'pageTitle' => 'Criar Vitrine • VitrineSaaS',
        'formData' => $formData,
    ]);
}

// 4. Logout
if ($path === '/sair' && $method === 'POST') {
    verify_csrf();
    clear_auth_session();
    flash('success', 'Você saiu da sua conta.');
    redirect('/');
}

// 5. Vitrine pública de produto: /loja/{slug}/produto/{productId}
if (preg_match('#^/loja/([a-z0-9-]+)/produto/([a-zA-Z0-9_-]+)$#', $path, $matches)) {
    $slug = $matches[1];
    $productId = $matches[2];

    if ($method === 'POST') {
        verify_csrf();
        $res = api_request('POST', "/api/stores/{$slug}/products/{$productId}/reviews", [
            'authorName' => trim((string) ($_POST['authorName'] ?? '')),
            'rating' => (int) ($_POST['rating'] ?? 5),
            'comment' => trim((string) ($_POST['comment'] ?? '')),
        ]);
        if ($res['ok']) {
            flash('success', 'Obrigado! Sua avaliação foi publicada.');
        } else {
            flash('error', $res['error'] ?? 'Não foi possível publicar sua avaliação.');
        }
        redirect("/loja/{$slug}/produto/{$productId}#avaliacoes");
    }

    $res = api_request('GET', "/api/stores/{$slug}/products/{$productId}");
    if (!$res['ok'] || empty($res['data']['product'])) {
        render_not_found($res['error'] ?? 'Produto não encontrado.');
    }

    $store = $res['data']['store'];
    $product = $res['data']['product'];
    render_view('store/product', [
        'pageTitle' => $product['name'] . ' • ' . $store['name'],
        'accentColor' => $store['accentColor'] ?? '#16a34a',
        'store' => $store,
        'product' => $product,
        'reviews' => $res['data']['reviews'] ?? [],
    ]);
}

// 6. Vitrine pública da empresa: /loja/{slug}
if (preg_match('#^/loja/([a-z0-9-]+)$#', $path, $matches) && $method === 'GET') {
    $slug = $matches[1];
    $category = trim((string) ($_GET['categoria'] ?? ''));
    $search = trim((string) ($_GET['q'] ?? ''));
    $query = http_build_query(array_filter([
        'category' => $category,
        'search' => $search,
    ]));

    $endpoint = "/api/stores/{$slug}" . ($query !== '' ? "?{$query}" : '');
    $res = api_request('GET', $endpoint);
    if (!$res['ok'] || empty($res['data']['store'])) {
        render_not_found($res['error'] ?? 'Vitrine não encontrada.');
    }

    $store = $res['data']['store'];
    render_view('store/show', [
        'pageTitle' => $store['name'] . ' • Vitrine Online',
        'accentColor' => $store['accentColor'] ?? '#16a34a',
        'store' => $store,
        'products' => $res['data']['products'] ?? [],
        'categories' => $res['data']['categories'] ?? [],
        'activeCategory' => $category,
        'searchQuery' => $search,
    ]);
}

// 7. Painel da empresa: dashboard
if ($path === '/painel' && $method === 'GET') {
    $store = require_authenticated_store();
    $prodRes = api_request('GET', '/api/my/products', null, true);
    $revRes = api_request('GET', '/api/my/reviews', null, true);

    render_view('admin/dashboard', [
        'pageTitle' => 'Painel • ' . $store['name'],
        'accentColor' => $store['accentColor'] ?? '#16a34a',
        'store' => $store,
        'products' => $prodRes['ok'] ? ($prodRes['data']['products'] ?? []) : [],
        'reviews' => $revRes['ok'] ? ($revRes['data']['reviews'] ?? []) : [],
    ]);
}

// 8. Criar produto
if ($path === '/painel/produtos/novo') {
    $store = require_authenticated_store();
    $formData = [];

    if ($method === 'POST') {
        verify_csrf();
        $fields = [
            'name' => trim((string) ($_POST['name'] ?? '')),
            'price' => trim((string) ($_POST['price'] ?? '')),
            'category' => trim((string) ($_POST['category'] ?? 'Geral')),
            'description' => trim((string) ($_POST['description'] ?? '')),
            'active' => isset($_POST['active']) ? 'true' : 'false',
            'featured' => isset($_POST['featured']) ? 'true' : 'false',
        ];
        $formData = [
            ...$fields,
            'active' => isset($_POST['active']),
            'featured' => isset($_POST['featured']),
        ];

        $files = normalize_uploaded_files('photos', 'photos');
        $res = api_multipart('POST', '/api/my/products', $fields, $files, true);
        if ($res['ok']) {
            flash('success', 'Produto cadastrado no catálogo!');
            redirect('/painel');
        }
        flash('error', $res['error'] ?? 'Não foi possível cadastrar o produto.');
    }

    render_view('admin/product_form', [
        'pageTitle' => 'Novo Produto • ' . $store['name'],
        'accentColor' => $store['accentColor'] ?? '#16a34a',
        'store' => $store,
        'product' => null,
        'formData' => $formData,
    ]);
}

// 9. Editar produto
if (preg_match('#^/painel/produtos/([a-zA-Z0-9_-]+)/editar$#', $path, $matches)) {
    $store = require_authenticated_store();
    $productId = $matches[1];

    $prodRes = api_request('GET', "/api/my/products/{$productId}", null, true);
    if (!$prodRes['ok'] || empty($prodRes['data']['product'])) {
        flash('error', 'Produto não encontrado.');
        redirect('/painel');
    }
    $product = $prodRes['data']['product'];
    $formData = [];

    if ($method === 'POST') {
        verify_csrf();
        $removeIds = array_values(array_filter(
            (array) ($_POST['removePhotoIds'] ?? []),
            fn($v) => is_string($v) && $v !== ''
        ));

        $fields = [
            'name' => trim((string) ($_POST['name'] ?? '')),
            'price' => trim((string) ($_POST['price'] ?? '')),
            'category' => trim((string) ($_POST['category'] ?? 'Geral')),
            'description' => trim((string) ($_POST['description'] ?? '')),
            'active' => isset($_POST['active']) ? 'true' : 'false',
            'featured' => isset($_POST['featured']) ? 'true' : 'false',
            'removePhotoIds' => implode(',', $removeIds),
        ];
        $formData = [
            ...$fields,
            'active' => isset($_POST['active']),
            'featured' => isset($_POST['featured']),
        ];

        $files = normalize_uploaded_files('photos', 'photos');
        $res = api_multipart('PUT', "/api/my/products/{$productId}", $fields, $files, true);
        if ($res['ok']) {
            flash('success', 'Produto atualizado com sucesso!');
            redirect('/painel');
        }
        flash('error', $res['error'] ?? 'Erro ao atualizar produto.');
    }

    render_view('admin/product_form', [
        'pageTitle' => 'Editar Produto • ' . $store['name'],
        'accentColor' => $store['accentColor'] ?? '#16a34a',
        'store' => $store,
        'product' => $product,
        'formData' => $formData,
    ]);
}

// 10. Excluir produto
if (preg_match('#^/painel/produtos/([a-zA-Z0-9_-]+)/excluir$#', $path, $matches) && $method === 'POST') {
    require_authenticated_store();
    verify_csrf();
    $res = api_request('DELETE', '/api/my/products/' . $matches[1], null, true);
    flash($res['ok'] ? 'success' : 'error', $res['ok'] ? 'Produto excluído.' : ($res['error'] ?? 'Erro ao excluir.'));
    redirect('/painel');
}

// 11. Moderar / excluir avaliação
if (preg_match('#^/painel/avaliacoes/([a-zA-Z0-9_-]+)/excluir$#', $path, $matches) && $method === 'POST') {
    require_authenticated_store();
    verify_csrf();
    $res = api_request('DELETE', '/api/my/reviews/' . $matches[1], null, true);
    flash($res['ok'] ? 'success' : 'error', $res['ok'] ? 'Avaliação removida.' : ($res['error'] ?? 'Erro ao remover.'));
    redirect('/painel');
}

// 12. Configurações da loja
if ($path === '/painel/config') {
    $store = require_authenticated_store();

    if ($method === 'POST') {
        verify_csrf();
        $action = (string) ($_POST['action'] ?? 'details');

        if ($action === 'media') {
            $kind = ($_POST['kind'] ?? 'logo') === 'banner' ? 'banner' : 'logo';
            $files = normalize_uploaded_files('file', 'file');
            if (empty($files)) {
                flash('error', 'Selecione uma imagem para enviar.');
                redirect('/painel/config');
            }
            $res = api_multipart('POST', '/api/my/store/media', ['kind' => $kind], $files, true);
            if ($res['ok'] && !empty($res['data']['store'])) {
                $_SESSION['auth_store'] = $res['data']['store'];
                flash('success', $kind === 'banner' ? 'Banner atualizado!' : 'Logo atualizado!');
            } else {
                flash('error', $res['error'] ?? 'Erro ao enviar imagem.');
            }
            redirect('/painel/config');
        } else {
            $res = api_request('PUT', '/api/my/store', [
                'name' => trim((string) ($_POST['name'] ?? '')),
                'slug' => trim((string) ($_POST['slug'] ?? '')),
                'whatsapp' => trim((string) ($_POST['whatsapp'] ?? '')),
                'city' => trim((string) ($_POST['city'] ?? '')),
                'description' => trim((string) ($_POST['description'] ?? '')),
                'accentColor' => trim((string) ($_POST['accentColor'] ?? '#16a34a')),
                'active' => isset($_POST['active']),
            ], true);

            if ($res['ok'] && !empty($res['data']['store'])) {
                $_SESSION['auth_store'] = $res['data']['store'];
                flash('success', 'Configurações da loja salvas!');
                redirect('/painel/config');
            }
            flash('error', $res['error'] ?? 'Não foi possível salvar as alterações.');
        }
    }

    render_view('admin/settings', [
        'pageTitle' => 'Configurações • ' . $store['name'],
        'accentColor' => $store['accentColor'] ?? '#16a34a',
        'store' => $store,
    ]);
}

render_not_found();

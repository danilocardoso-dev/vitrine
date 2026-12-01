<?php

declare(strict_types=1);

if (session_status() === PHP_SESSION_NONE) {
    session_start();
}

define('API_BASE_URL', rtrim(getenv('VITRINE_API_URL') ?: 'http://127.0.0.1:3001', '/'));
define('PUBLIC_API_URL', rtrim(getenv('VITRINE_PUBLIC_API_URL') ?: 'http://localhost:3001', '/'));

/**
 * Detecta o prefixo base da URL (ex: "" no servidor embutido ou "/vitrine/frontend/public" no XAMPP).
 */
function app_base_path(): string
{
    static $base = null;
    if ($base !== null) {
        return $base;
    }
    if (PHP_SAPI === 'cli-server') {
        $base = '';
        return $base;
    }
    $scriptName = str_replace('\\', '/', $_SERVER['SCRIPT_NAME'] ?? '');
    $dir = rtrim(dirname($scriptName), '/');
    $base = ($dir === '.' || $dir === '/') ? '' : $dir;
    return $base;
}

function url_for(string $path = '/'): string
{
    $normalized = '/' . ltrim($path, '/');
    return app_base_path() . $normalized;
}

function current_full_url(): string
{
    $scheme = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https' : 'http';
    $host = $_SERVER['HTTP_HOST'] ?? 'localhost:8000';
    $uri = $_SERVER['REQUEST_URI'] ?? '/';
    return $scheme . '://' . $host . $uri;
}

function e(mixed $value): string
{
    return htmlspecialchars((string) ($value ?? ''), ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

function format_brl(int $cents): string
{
    return 'R$ ' . number_format($cents / 100, 2, ',', '.');
}

function format_price_input(int $cents): string
{
    return number_format($cents / 100, 2, ',', '');
}

function format_whatsapp_display(string $digits): string
{
    $clean = preg_replace('/\D+/', '', $digits) ?: '';
    if (str_starts_with($clean, '55') && strlen($clean) >= 12) {
        $local = substr($clean, 2);
        $ddd = substr($local, 0, 2);
        $rest = substr($local, 2);
        if (strlen($rest) === 9) {
            return sprintf('(%s) %s-%s', $ddd, substr($rest, 0, 5), substr($rest, 5));
        }
        if (strlen($rest) === 8) {
            return sprintf('(%s) %s-%s', $ddd, substr($rest, 0, 4), substr($rest, 4));
        }
    }
    return $clean;
}

function safe_hex_color(?string $color, string $fallback = '#16a34a'): string
{
    $val = trim((string) $color);
    return preg_match('/^#[0-9a-fA-F]{6}$/', $val) ? strtolower($val) : $fallback;
}

function media_url(?string $url): ?string
{
    if (!$url) {
        return null;
    }
    if (str_starts_with($url, 'http://') || str_starts_with($url, 'https://')) {
        return $url;
    }
    return PUBLIC_API_URL . '/' . ltrim($url, '/');
}

function whatsapp_product_link(array $store, array $product, string $productUrl): string
{
    $phone = preg_replace('/\D+/', '', (string) ($store['whatsapp'] ?? ''));
    $price = format_brl((int) ($product['priceCents'] ?? 0));
    $message = sprintf(
        "Olá, *%s*! Gostaria de fazer um pedido pela vitrine:\n\n• *%s* (%s)\nLink do produto: %s",
        $store['name'] ?? 'Loja',
        $product['name'] ?? 'Produto',
        $price,
        $productUrl
    );
    return 'https://wa.me/' . $phone . '?text=' . rawurlencode($message);
}

function format_date_br(?string $iso): string
{
    if (!$iso) {
        return '';
    }
    try {
        $dt = new DateTimeImmutable($iso);
        return $dt->setTimezone(new DateTimeZone('America/Sao_Paulo'))->format('d/m/Y H:i');
    } catch (Throwable) {
        return '';
    }
}

function render_stars(float $avg): string
{
    $full = (int) round($avg);
    $html = '<span class="stars" aria-label="Nota ' . number_format($avg, 1, ',', '.') . ' de 5">';
    for ($i = 1; $i <= 5; $i++) {
        $filled = $i <= $full ? 'is-filled' : '';
        $html .= '<span class="star ' . $filled . '">★</span>';
    }
    $html .= '</span>';
    return $html;
}

function csrf_token(): string
{
    if (empty($_SESSION['csrf_token'])) {
        $_SESSION['csrf_token'] = bin2hex(random_bytes(24));
    }
    return $_SESSION['csrf_token'];
}

function verify_csrf(): void
{
    $submitted = (string) ($_POST['_csrf'] ?? '');
    $expected = (string) ($_SESSION['csrf_token'] ?? '');
    if ($expected === '' || !hash_equals($expected, $submitted)) {
        flash('error', 'Sessão de formulário expirada. Tente novamente.');
        redirect($_SERVER['REQUEST_URI'] ?? '/');
    }
}

function flash(string $type, string $message): void
{
    $_SESSION['flashes'][] = ['type' => $type, 'message' => $message];
}

function consume_flashes(): array
{
    $items = $_SESSION['flashes'] ?? [];
    unset($_SESSION['flashes']);
    return $items;
}

function redirect(string $path): never
{
    $target = str_starts_with($path, 'http') ? $path : url_for($path);
    header('Location: ' . $target);
    exit;
}

function is_logged_in(): bool
{
    return !empty($_SESSION['auth_token']) && !empty($_SESSION['auth_store']);
}

function current_store(): ?array
{
    return $_SESSION['auth_store'] ?? null;
}

function set_auth_session(array $payload): void
{
    session_regenerate_id(true);
    $_SESSION['auth_token'] = $payload['token'] ?? '';
    $_SESSION['auth_refresh_token'] = $payload['refreshToken'] ?? '';
    $_SESSION['auth_user'] = $payload['user'] ?? null;
    $_SESSION['auth_store'] = $payload['store'] ?? null;
}

function clear_auth_session(): void
{
    unset(
        $_SESSION['auth_token'],
        $_SESSION['auth_refresh_token'],
        $_SESSION['auth_user'],
        $_SESSION['auth_store']
    );
}

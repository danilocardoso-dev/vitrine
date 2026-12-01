<?php

declare(strict_types=1);

/**
 * Cliente HTTP simples sobre cURL para consumir a API Node.js.
 */
function api_request(string $method, string $path, ?array $jsonBody = null, bool $withAuth = false): array
{
    $token = $withAuth ? ($_SESSION['auth_token'] ?? '') : '';
    $res = perform_curl_json($method, $path, $jsonBody, $token);

    if ($withAuth && $res['status'] === 401 && !empty($_SESSION['auth_refresh_token'])) {
        if (try_refresh_auth_token()) {
            $res = perform_curl_json($method, $path, $jsonBody, $_SESSION['auth_token'] ?? '');
        }
    }

    return $res;
}

function api_multipart(string $method, string $path, array $fields = [], array $files = [], bool $withAuth = true): array
{
    $token = $withAuth ? ($_SESSION['auth_token'] ?? '') : '';
    $res = perform_curl_multipart($method, $path, $fields, $files, $token);

    if ($withAuth && $res['status'] === 401 && !empty($_SESSION['auth_refresh_token'])) {
        if (try_refresh_auth_token()) {
            $res = perform_curl_multipart($method, $path, $fields, $files, $_SESSION['auth_token'] ?? '');
        }
    }

    return $res;
}

function try_refresh_auth_token(): bool
{
    $refreshToken = (string) ($_SESSION['auth_refresh_token'] ?? '');
    if ($refreshToken === '') {
        return false;
    }
    $res = perform_curl_json('POST', '/api/auth/refresh', ['refreshToken' => $refreshToken], '');
    if ($res['ok'] && !empty($res['data']['token'])) {
        $_SESSION['auth_token'] = $res['data']['token'];
        if (!empty($res['data']['refreshToken'])) {
            $_SESSION['auth_refresh_token'] = $res['data']['refreshToken'];
        }
        return true;
    }
    clear_auth_session();
    return false;
}

function perform_curl_json(string $method, string $path, ?array $jsonBody, string $token): array
{
    $ch = curl_init(API_BASE_URL . $path);
    $headers = ['Accept: application/json'];
    if ($token !== '') {
        $headers[] = 'Authorization: Bearer ' . $token;
    }

    $opts = [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_CUSTOMREQUEST => strtoupper($method),
        CURLOPT_TIMEOUT => 15,
        CURLOPT_CONNECTTIMEOUT => 5,
    ];

    if ($jsonBody !== null) {
        $headers[] = 'Content-Type: application/json';
        $opts[CURLOPT_POSTFIELDS] = json_encode($jsonBody, JSON_UNESCAPED_UNICODE);
    }

    $opts[CURLOPT_HTTPHEADER] = $headers;
    curl_setopt_array($ch, $opts);

    return execute_curl_response($ch);
}

/**
 * Envia multipart/form-data mantendo nomes repetidos (ex.: múltiplos arquivos em "photos").
 */
function perform_curl_multipart(string $method, string $path, array $fields, array $files, string $token): array
{
    $boundary = '----VitrineBoundary' . bin2hex(random_bytes(12));
    $body = '';

    foreach ($fields as $name => $value) {
        $values = is_array($value) ? $value : [$value];
        foreach ($values as $item) {
            $body .= "--{$boundary}\r\n";
            $body .= 'Content-Disposition: form-data; name="' . str_replace('"', '', (string) $name) . "\"\r\n\r\n";
            $body .= (string) $item . "\r\n";
        }
    }

    foreach ($files as $file) {
        if (empty($file['tmp_name']) || !is_readable($file['tmp_name'])) {
            continue;
        }
        $fieldName = str_replace('"', '', (string) ($file['field'] ?? 'photos'));
        $fileName = str_replace(['"', "\r", "\n"], '', basename((string) ($file['name'] ?? 'upload.jpg')));
        $mimeType = (string) ($file['type'] ?? 'application/octet-stream');
        $content = file_get_contents($file['tmp_name']);
        if ($content === false) {
            continue;
        }

        $body .= "--{$boundary}\r\n";
        $body .= "Content-Disposition: form-data; name=\"{$fieldName}\"; filename=\"{$fileName}\"\r\n";
        $body .= "Content-Type: {$mimeType}\r\n\r\n";
        $body .= $content . "\r\n";
    }

    $body .= "--{$boundary}--\r\n";

    $ch = curl_init(API_BASE_URL . $path);
    $headers = [
        'Accept: application/json',
        "Content-Type: multipart/form-data; boundary={$boundary}",
    ];
    if ($token !== '') {
        $headers[] = 'Authorization: Bearer ' . $token;
    }

    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_CUSTOMREQUEST => strtoupper($method),
        CURLOPT_HTTPHEADER => $headers,
        CURLOPT_POSTFIELDS => $body,
        CURLOPT_TIMEOUT => 30,
        CURLOPT_CONNECTTIMEOUT => 5,
    ]);

    return execute_curl_response($ch);
}

function execute_curl_response(CurlHandle $ch): array
{
    $raw = curl_exec($ch);
    $curlErr = curl_error($ch);
    $status = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);

    if ($raw === false) {
        return [
            'ok' => false,
            'status' => 503,
            'data' => null,
            'error' => 'Não foi possível conectar ao backend Node.js (' . $curlErr . '). Verifique se ele está rodando na porta 3001.',
        ];
    }

    $decoded = json_decode($raw, true);
    $ok = $status >= 200 && $status < 300;
    return [
        'ok' => $ok,
        'status' => $status,
        'data' => is_array($decoded) ? $decoded : null,
        'error' => $ok ? null : ($decoded['error'] ?? 'Erro ao processar requisição (HTTP ' . $status . ').'),
    ];
}

/**
 * Converte estrutura padrão $_FILES['photos'] ou $_FILES['file'] em lista normalizada.
 */
function normalize_uploaded_files(string $inputName, string $targetField): array
{
    if (empty($_FILES[$inputName])) {
        return [];
    }
    $entry = $_FILES[$inputName];
    $normalized = [];

    if (is_array($entry['name'])) {
        $count = count($entry['name']);
        for ($i = 0; $i < $count; $i++) {
            if (($entry['error'][$i] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
                continue;
            }
            $normalized[] = [
                'field' => $targetField,
                'name' => $entry['name'][$i],
                'type' => $entry['type'][$i],
                'tmp_name' => $entry['tmp_name'][$i],
                'size' => $entry['size'][$i],
            ];
        }
    } elseif (($entry['error'] ?? UPLOAD_ERR_NO_FILE) === UPLOAD_ERR_OK) {
        $normalized[] = [
            'field' => $targetField,
            'name' => $entry['name'],
            'type' => $entry['type'],
            'tmp_name' => $entry['tmp_name'],
            'size' => $entry['size'],
        ];
    }

    return $normalized;
}

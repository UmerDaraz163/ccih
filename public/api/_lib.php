<?php
// Shared helpers for the CCIH data API. Not meant to be requested directly.
declare(strict_types=1);

require_once __DIR__ . '/config.php';

const COLLECTIONS = ['doctors', 'jobs', 'gallery', 'images'];
const MAX_BACKUPS = 50;

// ── Responses ────────────────────────────────────────────────────────────
function send_json($data, int $status = 200): void
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store, no-cache, must-revalidate');
    header('X-Content-Type-Options: nosniff');
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function fail(string $message, int $status = 400): void
{
    send_json(['ok' => false, 'error' => $message], $status);
}

function is_local_dev(): bool
{
    return PHP_SAPI === 'cli-server';
}

// ── Storage ──────────────────────────────────────────────────────────────
function data_dir(): string
{
    static $dir = null;
    if ($dir !== null) return $dir;

    $candidates = [];
    $env = getenv('CCIH_DATA_DIR');
    if ($env) $candidates[] = $env;
    if (DATA_DIR !== '') $candidates[] = DATA_DIR;
    if (is_local_dev()) $candidates[] = dirname(__DIR__, 2) . '/.local-data'; // project folder when testing locally
    $candidates[] = dirname(__DIR__, 2) . '/ccih-data';   // next to public_html
    $candidates[] = __DIR__ . '/_data';                   // fallback, blocked by .htaccess

    foreach ($candidates as $c) {
        if ((is_dir($c) || @mkdir($c, 0755, true)) && is_writable($c)) {
            $dir = rtrim($c, '/');
            if (strpos(realpath($dir) ?: $dir, realpath(__DIR__) ?: __DIR__) === 0) {
                // Inside the web root: make sure it can't be browsed.
                if (!file_exists("$dir/.htaccess")) {
                    @file_put_contents("$dir/.htaccess", "<IfModule mod_authz_core.c>\n  Require all denied\n</IfModule>\n<IfModule !mod_authz_core.c>\n  Deny from all\n</IfModule>\n");
                }
            }
            @mkdir("$dir/backups", 0755, true);
            return $dir;
        }
    }
    fail('Data folder is not writable. Set DATA_DIR in api/config.php.', 500);
    return '';
}

function collection_path(string $name): string
{
    return data_dir() . "/$name.json";
}

function read_collection(string $name): array
{
    if (!in_array($name, COLLECTIONS, true)) fail('Unknown collection');
    $path = collection_path($name);
    if (!file_exists($path)) {
        $seed = __DIR__ . "/seed/$name.json";
        $json = file_exists($seed) ? file_get_contents($seed) : '[]';
        $data = json_decode($json, true);
        if (!is_array($data)) $data = [];
        write_collection($name, $data, false);
        return $data;
    }
    $fh = fopen($path, 'r');
    flock($fh, LOCK_SH);
    $json = stream_get_contents($fh);
    flock($fh, LOCK_UN);
    fclose($fh);
    $data = json_decode((string)$json, true);
    return is_array($data) ? $data : [];
}

function write_collection(string $name, array $items, bool $backup = true): void
{
    $path = collection_path($name);
    if ($backup && file_exists($path)) {
        $bdir = data_dir() . '/backups';
        @copy($path, "$bdir/$name-" . date('Ymd-His') . '-' . substr(bin2hex(random_bytes(2)), 0, 4) . '.json');
        $old = glob("$bdir/$name-*.json") ?: [];
        sort($old);
        while (count($old) > MAX_BACKUPS) @unlink(array_shift($old));
    }
    $json = json_encode(array_values($items), JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    $tmp = $path . '.tmp' . bin2hex(random_bytes(4));
    if (file_put_contents($tmp, $json . "\n", LOCK_EX) === false || !rename($tmp, $path)) {
        @unlink($tmp);
        fail('Could not save data (check folder permissions).', 500);
    }
}

// ── Session / auth ───────────────────────────────────────────────────────
function start_session(): void
{
    if (session_status() === PHP_SESSION_ACTIVE) return;
    $https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
        || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');
    session_name('ccih_admin');
    session_set_cookie_params([
        'lifetime' => 0,
        'path'     => '/',
        'secure'   => $https,
        'httponly' => true,
        'samesite' => 'Strict',
    ]);
    session_start();
}

function auth_file(): string
{
    return data_dir() . '/auth.json';
}

function current_credentials(): array
{
    $f = auth_file();
    if (file_exists($f)) {
        $a = json_decode((string)file_get_contents($f), true);
        if (!empty($a['username']) && !empty($a['hash'])) return $a;
    }
    return ['username' => ADMIN_USERNAME, 'hash' => ADMIN_PASSWORD_HASH];
}

function is_logged_in(): bool
{
    return !empty($_SESSION['admin']) && ($_SESSION['expires'] ?? 0) > time();
}

function require_admin(): void
{
    if (!is_logged_in()) fail('Not logged in', 401);
    $_SESSION['expires'] = time() + 4 * 3600; // sliding 4h session
    $token = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
    if (!$token || !hash_equals($_SESSION['csrf'] ?? '', $token)) fail('Invalid session token. Reload the page.', 403);
}

// Simple brute-force protection: max 8 failed logins per IP per 15 minutes.
function login_throttle_check(): void
{
    $f = data_dir() . '/login-attempts.json';
    $all = file_exists($f) ? (json_decode((string)file_get_contents($f), true) ?: []) : [];
    $ip = $_SERVER['REMOTE_ADDR'] ?? 'unknown';
    $recent = array_filter($all[$ip] ?? [], fn($t) => $t > time() - 900);
    if (count($recent) >= 8) fail('Too many failed attempts. Try again in 15 minutes.', 429);
}

function login_throttle_record(bool $success): void
{
    $f = data_dir() . '/login-attempts.json';
    $all = file_exists($f) ? (json_decode((string)file_get_contents($f), true) ?: []) : [];
    $ip = $_SERVER['REMOTE_ADDR'] ?? 'unknown';
    foreach ($all as $k => $times) {
        $all[$k] = array_values(array_filter($times, fn($t) => $t > time() - 900));
        if (!$all[$k]) unset($all[$k]);
    }
    if ($success) unset($all[$ip]);
    else $all[$ip][] = time();
    @file_put_contents($f, json_encode($all), LOCK_EX);
}

// ── Validation helpers ───────────────────────────────────────────────────
function clean_str($v, int $max = 500): string
{
    if (!is_scalar($v)) return '';
    $s = trim(preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', (string)$v) ?? '');
    return function_exists('mb_substr') ? mb_substr($s, 0, $max) : substr($s, 0, $max);
}

function clean_list($v, int $maxItems = 60, int $maxLen = 500): array
{
    if (is_string($v)) $v = preg_split('/\r\n|\r|\n/', $v);
    if (!is_array($v)) return [];
    $out = [];
    foreach ($v as $item) {
        $s = clean_str($item, $maxLen);
        if ($s !== '') $out[] = $s;
        if (count($out) >= $maxItems) break;
    }
    return $out;
}

function clean_int_or_null($v): ?int
{
    if ($v === null || $v === '' || !is_numeric($v)) return null;
    return max(0, min(200, (int)$v));
}

function slugify(string $s): string
{
    $s = strtolower(trim(preg_replace('/[^A-Za-z0-9]+/', '-', $s) ?? '', '-'));
    return $s !== '' ? substr($s, 0, 60) : 'item';
}

// Base URL path of the site (e.g. "/" or "/subdir/"), derived from /api/xxx.php
function site_base(): string
{
    $base = rtrim(str_replace('\\', '/', dirname(dirname($_SERVER['SCRIPT_NAME'] ?? '/api/x.php'))), '/');
    return $base . '/';
}

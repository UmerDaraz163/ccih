<?php
// Admin API used by /admin. Every write action requires a logged-in session
// plus the CSRF token returned by "me"/"login".
declare(strict_types=1);
require __DIR__ . '/_lib.php';

start_session();

$action = $_GET['action'] ?? '';
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

$body = [];
if ($method === 'POST' && stripos($_SERVER['CONTENT_TYPE'] ?? '', 'application/json') !== false) {
    $body = json_decode((string)file_get_contents('php://input'), true);
    if (!is_array($body)) fail('Invalid JSON body');
}

switch ($action) {
    // ── Session ──────────────────────────────────────────────────────────
    case 'me':
        if (!is_logged_in()) send_json(['ok' => true, 'loggedIn' => false, 'localDev' => is_local_dev()]);
        send_json(['ok' => true, 'loggedIn' => true, 'username' => $_SESSION['admin'], 'csrf' => $_SESSION['csrf']]);

    case 'login':
        if ($method !== 'POST') fail('Method not allowed', 405);
        login_throttle_check();
        $cred = current_credentials();
        $user = clean_str($body['username'] ?? '', 100);
        $pass = (string)($body['password'] ?? '');
        $ok = hash_equals(strtolower($cred['username']), strtolower($user)) && password_verify($pass, $cred['hash']);
        if (!$ok && is_local_dev()) {
            $ok = hash_equals(strtolower(LOCAL_DEV_USERNAME), strtolower($user)) && hash_equals(LOCAL_DEV_PASSWORD, $pass);
            if ($ok) $cred['username'] = LOCAL_DEV_USERNAME;
        }
        login_throttle_record($ok);
        if (!$ok) fail('Wrong username or password', 401);
        session_regenerate_id(true);
        $_SESSION['admin'] = $cred['username'];
        $_SESSION['csrf'] = bin2hex(random_bytes(32));
        $_SESSION['expires'] = time() + 4 * 3600;
        send_json(['ok' => true, 'loggedIn' => true, 'username' => $cred['username'], 'csrf' => $_SESSION['csrf']]);

    case 'logout':
        $_SESSION = [];
        session_destroy();
        send_json(['ok' => true]);

    case 'password':
        if ($method !== 'POST') fail('Method not allowed', 405);
        require_admin();
        $cred = current_credentials();
        if (!password_verify((string)($body['current'] ?? ''), $cred['hash'])) fail('Current password is incorrect', 400);
        $new = (string)($body['new'] ?? '');
        if (strlen($new) < 10) fail('New password must be at least 10 characters', 400);
        $username = clean_str($body['username'] ?? $cred['username'], 100) ?: $cred['username'];
        $saved = file_put_contents(auth_file(), json_encode([
            'username' => $username,
            'hash'     => password_hash($new, PASSWORD_DEFAULT),
        ]), LOCK_EX);
        if ($saved === false) fail('Could not save new password', 500);
        @chmod(auth_file(), 0600);
        $_SESSION['admin'] = $username;
        send_json(['ok' => true, 'username' => $username]);

    // ── Data ─────────────────────────────────────────────────────────────
    case 'list':
        require_admin();
        send_json([
            'ok' => true,
            'doctors' => read_collection('doctors'),
            'jobs' => read_collection('jobs'),
            'gallery' => read_collection('gallery'),
            'images' => read_collection('images'),
            'imageSlots' => image_slots(),
        ]);

    case 'save':
        if ($method !== 'POST') fail('Method not allowed', 405);
        require_admin();
        $col = (string)($body['collection'] ?? '');
        $item = $body['item'] ?? null;
        if (!is_array($item)) fail('Missing item');
        $items = read_collection($col);
        if ($col === 'doctors') $saved = save_doctor($items, $item);
        elseif ($col === 'jobs') $saved = save_job($items, $item);
        elseif ($col === 'gallery') $saved = save_gallery($items, $item);
        else $saved = save_site_image($items, $item);
        write_collection($col, $items);
        send_json(['ok' => true, 'item' => $saved, $col => $items]);

    case 'delete':
        if ($method !== 'POST') fail('Method not allowed', 405);
        require_admin();
        $col = (string)($body['collection'] ?? '');
        $id = $body['id'] ?? null;
        $items = read_collection($col);
        $before = count($items);
        $items = array_values(array_filter($items, fn($x) => (string)($x['id'] ?? '') !== (string)$id));
        if (count($items) === $before) fail('Item not found', 404);
        if ($col === 'jobs' && !$items) fail('At least one job must remain listed', 400);
        write_collection($col, $items);
        send_json(['ok' => true, $col => $items]);

    case 'reorder':
        if ($method !== 'POST') fail('Method not allowed', 405);
        require_admin();
        $col = (string)($body['collection'] ?? '');
        $ids = array_map('strval', is_array($body['ids'] ?? null) ? $body['ids'] : []);
        $items = read_collection($col);
        $byId = [];
        foreach ($items as $x) $byId[(string)$x['id']] = $x;
        if (count($ids) !== count($byId) || array_diff(array_keys($byId), $ids)) fail('Order list does not match current data. Reload and try again.', 409);
        $items = array_map(fn($id) => $byId[$id], $ids);
        write_collection($col, $items);
        send_json(['ok' => true, $col => $items]);

    case 'upload':
        if ($method !== 'POST') fail('Method not allowed', 405);
        require_admin();
        send_json(['ok' => true, 'url' => handle_upload((string)($_GET['kind'] ?? 'doctors'))]);

    default:
        fail('Unknown action', 404);
}

// ── Item handlers ────────────────────────────────────────────────────────
function clean_image_path($photo): ?string
{
    if (!is_string($photo)) return null;
    $photo = clean_str($photo, 300);
    if ($photo === '') return null;
    if ($photo[0] !== '/' || strpos($photo, '..') !== false || strpos($photo, '//') === 0) fail('Invalid photo path');
    return $photo;
}

// The list of replaceable image spots (built from src/data/siteImages.json).
function image_slots(): array
{
    $f = __DIR__ . '/seed/site-image-slots.json';
    $slots = file_exists($f) ? json_decode((string)file_get_contents($f), true) : [];
    return is_array($slots) ? $slots : [];
}

// Site images store only replacements: { id: <spot key>, src: <uploaded path> }.
function save_site_image(array &$items, array $in): array
{
    $key = clean_str($in['id'] ?? '', 80);
    $known = array_column(image_slots(), 'key');
    if (!in_array($key, $known, true)) fail('Unknown image spot');
    $src = clean_image_path($in['src'] ?? null);
    if ($src === null) fail('Photo is required');
    $img = ['id' => $key, 'src' => $src];
    foreach ($items as $i => $x) {
        if (($x['id'] ?? '') === $key) {
            $items[$i] = $img;
            return $img;
        }
    }
    $items[] = $img;
    return $img;
}

function save_gallery(array &$items, array $in): array
{
    $src = clean_image_path($in['src'] ?? null);
    if ($src === null) fail('Photo is required');
    $photo = ['id' => 0, 'src' => $src, 'alt' => clean_str($in['alt'] ?? '', 150)];

    $id = isset($in['id']) && is_numeric($in['id']) ? (int)$in['id'] : null;
    if ($id !== null) {
        foreach ($items as $i => $x) {
            if ((int)($x['id'] ?? -1) === $id) {
                $photo['id'] = $id;
                $items[$i] = $photo;
                return $photo;
            }
        }
        fail('Photo not found (it may have been deleted). Reload the page.', 404);
    }
    if (count($items) >= 300) fail('Gallery limit reached (300 photos). Delete some first.');
    $max = 0;
    foreach ($items as $x) $max = max($max, (int)($x['id'] ?? 0));
    $photo['id'] = $max + 1;
    $items[] = $photo;
    return $photo;
}

function save_doctor(array &$items, array $in): array
{
    $name = clean_str($in['name'] ?? '', 150);
    if ($name === '') fail('Doctor name is required');

    $photo = clean_image_path($in['photo'] ?? null);

    $doc = [
        'id'      => 0,
        'name'    => $name,
        'spec'    => clean_str($in['spec'] ?? '', 150),
        'branch'  => clean_str($in['branch'] ?? '', 150),
        'opdDays' => clean_str($in['opdDays'] ?? '', 150),
        'time'    => clean_str($in['time'] ?? '', 150),
        'fee'     => clean_str($in['fee'] ?? '', 50),
        'photo'   => $photo,
    ];
    if (!empty($in['featured'])) $doc['featured'] = true;
    $bio = clean_str($in['bio'] ?? '', 5000);
    if ($bio !== '') $doc['bio'] = $bio;
    $cert = clean_str($in['certification'] ?? '', 2000);
    if ($cert !== '') $doc['certification'] = $cert;

    $id = isset($in['id']) && is_numeric($in['id']) ? (int)$in['id'] : null;
    if ($id !== null) {
        foreach ($items as $i => $x) {
            if ((int)($x['id'] ?? -1) === $id) {
                $doc['id'] = $id;
                $items[$i] = $doc;
                return $doc;
            }
        }
        fail('Doctor not found (it may have been deleted). Reload the page.', 404);
    }
    $max = 0;
    foreach ($items as $x) $max = max($max, (int)($x['id'] ?? 0));
    $doc['id'] = $max + 1;
    $items[] = $doc;
    return $doc;
}

function save_job(array &$items, array $in): array
{
    $title = clean_str($in['title'] ?? '', 150);
    if ($title === '') fail('Job title is required');

    $job = [
        'id'               => '',
        'title'            => $title,
        'location'         => clean_str($in['location'] ?? '', 100),
        'department'       => clean_str($in['department'] ?? '', 100),
        'type'             => clean_str($in['type'] ?? '', 50),
        'overview'         => clean_str($in['overview'] ?? '', 5000),
        'responsibilities' => clean_list($in['responsibilities'] ?? []),
        'education'        => clean_list($in['education'] ?? []),
    ];
    foreach (['skills', 'traits'] as $k) {
        $list = clean_list($in[$k] ?? []);
        if ($list) $job[$k] = $list; // page only shows these sections when present
    }
    $job['kpis'] = clean_list($in['kpis'] ?? []);

    $ec = is_array($in['eligibilityCriteria'] ?? null) ? $in['eligibilityCriteria'] : [];
    $criteria = [];
    foreach (['minYearsExperience', 'maxYearsExperience', 'minAge', 'maxAge'] as $k) {
        $v = clean_int_or_null($ec[$k] ?? null);
        if ($v !== null) $criteria[$k] = $v;
    }
    $criteria['educationKeywords'] = array_map('strtolower', clean_list(
        is_string($ec['educationKeywords'] ?? null) ? explode(',', $ec['educationKeywords']) : ($ec['educationKeywords'] ?? []),
        40, 60
    ));
    $job['eligibilityCriteria'] = $criteria;

    $id = clean_str($in['id'] ?? '', 80);
    if ($id !== '') {
        foreach ($items as $i => $x) {
            if (($x['id'] ?? '') === $id) {
                $job['id'] = $id;
                $items[$i] = $job;
                return $job;
            }
        }
        fail('Job not found (it may have been deleted). Reload the page.', 404);
    }
    $base = slugify($title);
    $existing = array_map(fn($x) => (string)($x['id'] ?? ''), $items);
    $new = $base;
    for ($n = 2; in_array($new, $existing, true); $n++) $new = "$base-$n";
    $job['id'] = $new;
    $items[] = $job;
    return $job;
}

function handle_upload(string $kind): string
{
    if (!in_array($kind, ['doctors', 'gallery', 'site'], true)) fail('Invalid upload type');
    $f = $_FILES['photo'] ?? null;
    if (!$f || !is_array($f) || ($f['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
        $err = $f['error'] ?? UPLOAD_ERR_NO_FILE;
        fail($err === UPLOAD_ERR_INI_SIZE || $err === UPLOAD_ERR_FORM_SIZE ? 'File is too large for the server' : 'No file uploaded');
    }
    if ($f['size'] > MAX_UPLOAD_BYTES) fail('Photo must be under ' . round(MAX_UPLOAD_BYTES / 1048576) . ' MB');
    if (!is_uploaded_file($f['tmp_name'])) fail('Invalid upload');

    $info = @getimagesize($f['tmp_name']);
    $types = [IMAGETYPE_JPEG => 'jpg', IMAGETYPE_PNG => 'png', IMAGETYPE_WEBP => 'webp', IMAGETYPE_GIF => 'gif'];
    if (!$info || !isset($types[$info[2]])) fail('Only JPG, PNG, WEBP or GIF images are allowed');
    $ext = $types[$info[2]];

    $dir = dirname(__DIR__) . '/uploads/' . $kind;
    if (!is_dir($dir) && !@mkdir($dir, 0755, true)) fail('Could not create uploads folder', 500);
    $guard = dirname(__DIR__) . '/uploads/.htaccess';
    if (!file_exists($guard)) {
        @copy(__DIR__ . '/uploads.htaccess', $guard);
    }

    $base = slugify(pathinfo((string)$f['name'], PATHINFO_FILENAME));
    $name = $base . '-' . bin2hex(random_bytes(4)) . '.' . $ext;
    if (!move_uploaded_file($f['tmp_name'], "$dir/$name")) fail('Could not save the uploaded file', 500);
    @chmod("$dir/$name", 0644);
    return site_base() . 'uploads/' . $kind . '/' . $name;
}

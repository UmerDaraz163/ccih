<?php
// ── CCIH admin configuration ─────────────────────────────────────────────
// Initial login for /admin. After you change the password from the dashboard
// (Settings tab) the new one is stored in the data folder and overrides this.
// To reset a forgotten password: delete auth.json from the data folder.
define('ADMIN_USERNAME', 'admin');
define('ADMIN_PASSWORD_HASH', '$2y$10$fKG9z8XXheLBrTqiV3flOOYqmoNNBzIFOUEwUwKsCgRRMAtwiIHUG');

// Local testing only: these credentials work ONLY on PHP's built-in dev server
// (`npm run serve:local` / `php -S`). cPanel never runs that server, so they
// are ignored on the live site.
define('LOCAL_DEV_USERNAME', 'admin');
define('LOCAL_DEV_PASSWORD', 'admin123');

// Where edited data is stored. Default: a "ccih-data" folder next to
// public_html (outside the web root, so redeploys never overwrite it).
// Leave empty for the default, or set an absolute path.
define('DATA_DIR', '');

// Max uploaded photo size in bytes.
define('MAX_UPLOAD_BYTES', 5 * 1024 * 1024);

<?php
// Public, read-only: the website loads doctors and jobs from here.
declare(strict_types=1);
require __DIR__ . '/_lib.php';

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'GET') fail('Method not allowed', 405);

send_json([
    'doctors' => read_collection('doctors'),
    'jobs'    => read_collection('jobs'),
    'gallery' => read_collection('gallery'),
    'images'  => read_collection('images'),
]);

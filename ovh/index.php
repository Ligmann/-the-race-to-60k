<?php
require __DIR__ . '/lib.php';

if (!logged_in()) {
    redirect('login');
}
header('Content-Type: text/html; charset=utf-8');
header('Cache-Control: no-cache');
readfile(__DIR__ . '/app/index.html');

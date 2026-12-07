<?php
require __DIR__ . '/lib.php';

$error = null;

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'POST') {
    $ip = $_SERVER['REMOTE_ADDR'] ?? '?';
    $q = db()->prepare('SELECT fails, until FROM proby WHERE ip = ?');
    $q->execute([$ip]);
    $row = $q->fetch() ?: ['fails' => 0, 'until' => 0];
    $fails = (int)$row['fails'];
    $until = (int)$row['until'];

    if ($until > time()) {
        $error = 'Za dużo prób 🚨 Odczekaj ' . ($until - time()) . ' s';
    } elseif (check_pin((string)($_POST['pin'] ?? ''))) {
        db()->prepare('DELETE FROM proby WHERE ip = ?')->execute([$ip]);
        set_login(true);
        redirect('');
    } else {
        $fails++;
        if ($fails >= MAX_FAILS) { // 5 błędów → minuta blokady
            $fails = 0;
            $until = time() + LOCK_SECONDS;
            $error = 'Za dużo prób 🚨 Odczekaj ' . LOCK_SECONDS . ' s';
        } else {
            $until = 0;
            $error = 'Złe hasło 🙅 Zostało prób: ' . (MAX_FAILS - $fails);
        }
        db()->prepare('INSERT OR REPLACE INTO proby (ip, fails, until) VALUES (?, ?, ?)')
            ->execute([$ip, $fails, $until]);
    }
}

header('Content-Type: text/html; charset=utf-8');
if ($error === null) {
    readfile(__DIR__ . '/app/login.html');
} else {
    $html = (string)file_get_contents(__DIR__ . '/app/login_error.html');
    echo str_replace('%%ERROR%%', htmlspecialchars($error, ENT_QUOTES, 'UTF-8'), $html);
}

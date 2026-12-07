<?php
// Wyścig do 60 000 zł — wersja PHP na hosting współdzielony (OVH).
// Odpowiednik app.py: te same adresy API, ta sama baza SQLite, to samo logowanie.
declare(strict_types=1);
date_default_timezone_set('Europe/Warsaw');

const GOAL = 60000;
const PLAYERS = ['Damian', 'Dawid'];
const AUTH_COOKIE = 'wyscig_auth';
const MAX_FAILS = 5;
const LOCK_SECONDS = 60;

// app/config.php: sól + skrót hasła (PBKDF2), klucz do podpisywania ciasteczka. Hasła jawnie tu nie ma.
$CONFIG = require __DIR__ . '/app/config.php';

function db(): PDO
{
    static $pdo = null;
    if ($pdo === null) {
        $pdo = new PDO('sqlite:' . __DIR__ . '/app/wyscig.db');
        $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
        $pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
        $pdo->exec('CREATE TABLE IF NOT EXISTS wplaty (
            id         INTEGER PRIMARY KEY AUTOINCREMENT,
            osoba      TEXT    NOT NULL,
            kwota      REAL    NOT NULL,
            created_at TEXT    NOT NULL,
            opis       TEXT    NOT NULL DEFAULT \'\'
        )');
        $cols = array_column($pdo->query('PRAGMA table_info(wplaty)')->fetchAll(), 'name');
        if (!in_array('opis', $cols, true)) { // migracja starej bazy
            $pdo->exec("ALTER TABLE wplaty ADD COLUMN opis TEXT NOT NULL DEFAULT ''");
        }
        $pdo->exec('CREATE TABLE IF NOT EXISTS push_subs (
            endpoint   TEXT PRIMARY KEY,
            p256dh     TEXT NOT NULL,
            auth       TEXT NOT NULL,
            created_at TEXT NOT NULL
        )');
        $pdo->exec('CREATE TABLE IF NOT EXISTS proby (
            ip    TEXT PRIMARY KEY,
            fails INTEGER NOT NULL,
            until INTEGER NOT NULL
        )');
    }
    return $pdo;
}

function state(): array
{
    $out = ['goal' => GOAL, 'players' => []];
    $q = db()->prepare('SELECT id, kwota, opis, created_at FROM wplaty WHERE osoba = ? ORDER BY id DESC');
    foreach (PLAYERS as $name) {
        $q->execute([$name]);
        $history = [];
        $total = 0.0;
        foreach ($q->fetchAll() as $r) {
            $k = (float)$r['kwota'];
            $total += $k;
            $history[] = ['id' => (int)$r['id'], 'kwota' => $k, 'opis' => (string)$r['opis'], 'created_at' => $r['created_at']];
        }
        $out['players'][$name] = ['total' => round($total, 2), 'history' => $history];
    }
    return $out;
}

// wysyła odpowiedź do przeglądarki, ale skrypt działa dalej (np. żeby rozesłać powiadomienia)
function json_send_then_continue($data): void
{
    ignore_user_abort(true);
    $out = json_encode($data, JSON_UNESCAPED_UNICODE);
    http_response_code(200);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    header('Content-Length: ' . strlen((string)$out));
    header('Connection: close');
    echo $out;
    if (function_exists('fastcgi_finish_request')) {
        fastcgi_finish_request();
    } else {
        @ob_end_flush();
        flush();
    }
}

function json_out($data, int $code = 200): void
{
    http_response_code($code);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}

// ---------- logowanie: podpisane ciasteczko ważne rok ----------
function is_https(): bool
{
    return (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
        || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https')
        || (($_SERVER['SERVER_PORT'] ?? '') == '443');
}

function base_path(): string
{
    $dir = rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? '/')), '/');
    return $dir . '/';
}

function auth_token(int $exp): string
{
    global $CONFIG;
    return $exp . '.' . hash_hmac('sha256', 'ok|' . $exp, $CONFIG['secret']);
}

function logged_in(): bool
{
    $c = (string)($_COOKIE[AUTH_COOKIE] ?? '');
    $exp = explode('.', $c, 2)[0];
    if (!ctype_digit($exp) || (int)$exp < time()) {
        return false;
    }
    return hash_equals(auth_token((int)$exp), $c);
}

function set_login(bool $on): void
{
    $exp = $on ? time() + 365 * 86400 : time() - 3600;
    setcookie(AUTH_COOKIE, $on ? auth_token($exp) : '', [
        'expires' => $exp,
        'path' => base_path(),
        'secure' => is_https(),
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
}

function check_pin(string $pin): bool
{
    global $CONFIG;
    $h = hash_pbkdf2('sha256', $pin, $CONFIG['salt'], (int)$CONFIG['iterations']);
    return hash_equals($CONFIG['pin_hash'], $h);
}

function redirect(string $to): void
{
    header('Location: ' . base_path() . $to, true, 302);
    exit;
}

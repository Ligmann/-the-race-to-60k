<?php
require __DIR__ . '/lib.php';
require __DIR__ . '/push.php';

if (!logged_in()) {
    json_out(['error' => 'Zaloguj się 🔒'], 401);
}

$a = $_GET['a'] ?? '';
$id = (int)($_GET['id'] ?? 0);
if ($a === '') {
    // zapas, gdyby serwer ominął reguły z .htaccess: rozpoznaj akcję po adresie (.../api/state, .../api/wplata/12)
    $path = (string)parse_url($_SERVER['REQUEST_URI'] ?? '', PHP_URL_PATH);
    if (preg_match('#/api/state$#', $path)) {
        $a = 'state';
    } elseif (preg_match('#/api/wplata/([0-9]+)$#', $path, $m)) {
        $a = 'item';
        $id = (int)$m[1];
    } elseif (preg_match('#/api/wplata$#', $path)) {
        $a = 'add';
    } elseif (preg_match('#/api/push/(key|subscribe|unsubscribe)$#', $path, $m)) {
        $a = 'push_' . $m[1];
    }
}
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

if ($a === 'state' && $method === 'GET') {
    json_out(state());
}

function read_json(): array
{
    $data = json_decode((string)file_get_contents('php://input'), true);
    return is_array($data) ? $data : [];
}

// zwraca [kwota, opis] albo kończy błędem 400
function parse_entry(array $data): array
{
    $raw = str_replace(',', '.', trim((string)($data['kwota'] ?? '')));
    if (!is_numeric($raw)) {
        json_out(['error' => 'To nie wygląda na kwotę 🤨'], 400);
    }
    $kwota = round((float)$raw, 2);
    if ($kwota == 0 || abs($kwota) > 1000000) {
        json_out(['error' => 'Kwota z kosmosu 🛸'], 400);
    }
    $opis = trim((string)preg_replace('/\s+/u', ' ', (string)($data['opis'] ?? '')));
    if (preg_match('/^.{0,120}/us', $opis, $m)) { // max 120 znaków (bez wymagania mbstring)
        $opis = $m[0];
    }
    return [$kwota, $opis];
}

if ($a === 'add' && $method === 'POST') {
    $data = read_json();
    $osoba = $data['osoba'] ?? null;
    if (!in_array($osoba, PLAYERS, true)) {
        json_out(['error' => 'Nieznany zawodnik'], 400);
    }
    [$kwota, $opis] = parse_entry($data);
    db()->prepare('INSERT INTO wplaty (osoba, kwota, opis, created_at) VALUES (?, ?, ?, ?)')
        ->execute([$osoba, $kwota, $opis, date('Y-m-d H:i')]);
    json_send_then_continue(state());
    // powiadomienia idą już po wysłaniu odpowiedzi — wpłata nie czeka na serwery push
    push_notify_wplata($osoba, $kwota, $opis, (string)($data['push_endpoint'] ?? ''));
    exit;
}

// ---------- powiadomienia push ----------
if ($a === 'push_key' && $method === 'GET') {
    json_out(['key' => vapid_public_b64()]);
}

if ($a === 'push_subscribe' && $method === 'POST') {
    if (!push_save(read_json())) {
        json_out(['error' => 'Zła subskrypcja powiadomień'], 400);
    }
    json_out(['ok' => true]);
}

if ($a === 'push_unsubscribe' && $method === 'POST') {
    push_remove((string)(read_json()['endpoint'] ?? ''));
    json_out(['ok' => true]);
}

// .../api/wplata/12 — DELETE usuwa, PUT/POST edytuje (kwota + opis)
if (($a === 'item' || $a === 'del') && $method === 'DELETE') {
    db()->prepare('DELETE FROM wplaty WHERE id = ?')->execute([$id]);
    json_out(state());
}

if (($a === 'item' || $a === 'del') && ($method === 'PUT' || $method === 'POST')) {
    $data = read_json();
    [$kwota, $opis] = parse_entry($data);
    $q = db()->prepare('SELECT id, osoba, kwota, opis, created_at FROM wplaty WHERE id = ?');
    $q->execute([$id]);
    $before = $q->fetch();
    if (!$before) {
        json_out(['error' => 'Nie ma takiego wpisu 🤷'], 404);
    }
    db()->prepare('UPDATE wplaty SET kwota = ?, opis = ? WHERE id = ?')->execute([$kwota, $opis, $id]);
    $changed = round((float)$before['kwota'], 2) != $kwota || (string)$before['opis'] !== $opis;
    if (!$changed) {
        json_out(state()); // nic się nie zmieniło — bez powiadomienia
    }
    json_send_then_continue(state());
    push_notify_edycja((string)$before['osoba'], $before, $kwota, $opis, (string)($data['push_endpoint'] ?? ''));
    exit;
}

json_out(['error' => 'Nie ma takiej ścieżki'], 404);

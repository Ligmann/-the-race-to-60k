<?php
// Powiadomienia Web Push bez zewnętrznych bibliotek (tylko OpenSSL + cURL).
// Szyfrowanie treści: RFC 8291 (aes128gcm), podpis serwera: VAPID (RFC 8292, ES256).
// Klucz VAPID generuje się sam przy pierwszym użyciu i leży w app/vapid.pem (folder niedostępny z sieci).
declare(strict_types=1);

const VAPID_FILE = __DIR__ . '/app/vapid.pem';
// nagłówek DER klucza publicznego P-256 (SubjectPublicKeyInfo) — po nim 65 bajtów klucza
const P256_SPKI_PREFIX = '3059301306072a8648ce3d020106082a8648ce3d030107034200';

function b64u_enc(string $s): string
{
    return rtrim(strtr(base64_encode($s), '+/', '-_'), '=');
}

function b64u_dec(string $s): string
{
    return (string)base64_decode(strtr($s, '-_', '+/') . str_repeat('=', (4 - strlen($s) % 4) % 4));
}

function ec_new_key()
{
    $k = openssl_pkey_new(['private_key_type' => OPENSSL_KEYTYPE_EC, 'curve_name' => 'prime256v1']);
    if ($k === false) {
        throw new RuntimeException('OpenSSL nie umie utworzyć klucza EC');
    }
    return $k;
}

// klucz publiczny w formie „surowej”: 0x04 || X || Y (65 bajtów)
function ec_raw_public($key): string
{
    $ec = openssl_pkey_get_details($key)['ec'];
    return "\x04" . str_pad($ec['x'], 32, "\0", STR_PAD_LEFT) . str_pad($ec['y'], 32, "\0", STR_PAD_LEFT);
}

function ec_public_from_raw(string $raw)
{
    $pem = "-----BEGIN PUBLIC KEY-----\n"
        . chunk_split(base64_encode(hex2bin(P256_SPKI_PREFIX) . $raw), 64, "\n")
        . "-----END PUBLIC KEY-----\n";
    $k = openssl_pkey_get_public($pem);
    if ($k === false) {
        throw new RuntimeException('Zły klucz publiczny subskrypcji');
    }
    return $k;
}

function vapid_key()
{
    static $key = null;
    if ($key === null) {
        if (!is_file(VAPID_FILE)) {
            $new = ec_new_key();
            openssl_pkey_export($new, $pem);
            file_put_contents(VAPID_FILE, $pem, LOCK_EX);
            @chmod(VAPID_FILE, 0600);
        }
        $key = openssl_pkey_get_private((string)file_get_contents(VAPID_FILE));
    }
    return $key;
}

function vapid_public_b64(): string
{
    return b64u_enc(ec_raw_public(vapid_key()));
}

// podpis ECDSA z OpenSSL jest w DER — JWT potrzebuje surowego r||s (64 bajty)
function der_to_raw_sig(string $der): string
{
    $pos = 2;
    if (ord($der[1]) & 0x80) {
        $pos += ord($der[1]) & 0x7f;
    }
    $out = '';
    for ($i = 0; $i < 2; $i++) {
        $len = ord($der[$pos + 1]);
        $int = ltrim(substr($der, $pos + 2, $len), "\0");
        $out .= str_pad($int, 32, "\0", STR_PAD_LEFT);
        $pos += 2 + $len;
    }
    return $out;
}

function vapid_header(string $endpoint): string
{
    $u = parse_url($endpoint);
    $claims = [
        'aud' => $u['scheme'] . '://' . $u['host'] . (isset($u['port']) ? ':' . $u['port'] : ''),
        'exp' => time() + 12 * 3600,
        // kontakt dla serwisu push: adres tej aplikacji (bez prywatnych danych)
        'sub' => 'https://' . ($_SERVER['HTTP_HOST'] ?? 'localhost') . base_path(),
    ];
    $data = b64u_enc('{"typ":"JWT","alg":"ES256"}') . '.' . b64u_enc((string)json_encode($claims, JSON_UNESCAPED_SLASHES));
    openssl_sign($data, $der, vapid_key(), OPENSSL_ALGO_SHA256);
    return 'vapid t=' . $data . '.' . b64u_enc(der_to_raw_sig($der)) . ', k=' . vapid_public_b64();
}

// RFC 8291: szyfruje treść dla jednej subskrypcji, zwraca gotowe ciało żądania
function push_encrypt(string $payload, string $uaPublic, string $authSecret): string
{
    $as = ec_new_key();
    $asPublic = ec_raw_public($as);
    $ecdh = openssl_pkey_derive(ec_public_from_raw($uaPublic), $as);
    if ($ecdh === false) {
        throw new RuntimeException('ECDH nie wyszło');
    }
    $prkKey = hash_hmac('sha256', $ecdh, $authSecret, true);
    $ikm = hash_hmac('sha256', "WebPush: info\0" . $uaPublic . $asPublic . "\x01", $prkKey, true);
    $salt = random_bytes(16);
    $prk = hash_hmac('sha256', $ikm, $salt, true);
    $cek = substr(hash_hmac('sha256', "Content-Encoding: aes128gcm\0\x01", $prk, true), 0, 16);
    $nonce = substr(hash_hmac('sha256', "Content-Encoding: nonce\0\x01", $prk, true), 0, 12);
    $tag = '';
    $cipher = openssl_encrypt($payload . "\x02", 'aes-128-gcm', $cek, OPENSSL_RAW_DATA, $nonce, $tag);
    return $salt . pack('N', 4096) . chr(65) . $asPublic . $cipher . $tag;
}

function push_save(array $sub): bool
{
    $endpoint = (string)($sub['endpoint'] ?? '');
    $p256dh = (string)($sub['keys']['p256dh'] ?? '');
    $auth = (string)($sub['keys']['auth'] ?? '');
    if (!preg_match('#^https://#', $endpoint) || strlen($endpoint) > 1000
        || strlen(b64u_dec($p256dh)) !== 65 || strlen(b64u_dec($auth)) !== 16) {
        return false;
    }
    db()->prepare('INSERT OR REPLACE INTO push_subs (endpoint, p256dh, auth, created_at) VALUES (?, ?, ?, ?)')
        ->execute([$endpoint, $p256dh, $auth, date('Y-m-d H:i')]);
    return true;
}

function push_remove(string $endpoint): void
{
    db()->prepare('DELETE FROM push_subs WHERE endpoint = ?')->execute([$endpoint]);
}

// wysyła do wszystkich zapisanych telefonów (oprócz $skipEndpoint — urządzenia, z którego wpłacono)
function push_send_all(array $message, string $skipEndpoint = ''): void
{
    if (!function_exists('curl_multi_init')) {
        return;
    }
    $subs = db()->query('SELECT endpoint, p256dh, auth FROM push_subs')->fetchAll();
    $payload = (string)json_encode($message, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    $mh = curl_multi_init();
    $handles = [];
    foreach ($subs as $s) {
        if ($s['endpoint'] === $skipEndpoint) {
            continue;
        }
        try {
            $body = push_encrypt($payload, b64u_dec($s['p256dh']), b64u_dec($s['auth']));
            $auth = vapid_header($s['endpoint']);
        } catch (Throwable $e) {
            continue;
        }
        $ch = curl_init($s['endpoint']);
        curl_setopt_array($ch, [
            CURLOPT_POST => true,
            CURLOPT_POSTFIELDS => $body,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT => 6,
            CURLOPT_CONNECTTIMEOUT => 3,
            CURLOPT_HTTPHEADER => [
                'Authorization: ' . $auth,
                'Content-Encoding: aes128gcm',
                'Content-Type: application/octet-stream',
                'TTL: 86400',
                'Urgency: high',
            ],
        ]);
        curl_multi_add_handle($mh, $ch);
        $handles[] = [$ch, $s['endpoint']];
    }
    do {
        $status = curl_multi_exec($mh, $running);
        if ($running) {
            curl_multi_select($mh, 1.0);
        }
    } while ($running && $status === CURLM_OK);
    foreach ($handles as [$ch, $endpoint]) {
        $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
        if ($code === 404 || $code === 410) {
            push_remove($endpoint); // telefon wypisał się / odinstalował apkę
        }
        curl_multi_remove_handle($mh, $ch);
        if (PHP_VERSION_ID < 80000) {
            curl_close($ch);
        }
    }
    curl_multi_close($mh);
}

function push_fmt(float $n): string
{
    $s = number_format($n, 2, ',', ' ');
    return substr($s, -3) === ',00' ? substr($s, 0, -3) : $s;
}

function push_total_line(string $osoba): string
{
    $total = (float)(state()['players'][$osoba]['total'] ?? 0);
    return 'Razem: ' . push_fmt($total) . ' zł (' . number_format(max(0.0, $total / GOAL * 100), 1, ',', '') . '% z 60 000)';
}

function push_icon(string $osoba): string
{
    return ['Damian' => '🚀', 'Dawid' => '✈️'][$osoba] ?? '💸';
}

function push_safe_send(array $message, string $skipEndpoint): void
{
    try {
        push_send_all($message, $skipEndpoint);
    } catch (Throwable $e) {
        // powiadomienie to dodatek — wpłata i tak jest zapisana
    }
}

function push_notify_wplata(string $osoba, float $kwota, string $opis, string $skipEndpoint = ''): void
{
    $icon = push_icon($osoba);
    $title = $kwota >= 0
        ? "$icon $osoba wrzuca +" . push_fmt($kwota) . ' zł'
        : "$icon $osoba wypłaca " . push_fmt(abs($kwota)) . ' zł 🍕';
    $body = ($opis !== '' ? "📝 $opis\n" : '') . push_total_line($osoba);
    push_safe_send(['title' => $title, 'body' => $body, 'tag' => 'wplata'], $skipEndpoint);
}

// edycja: pokazuje, co się zmieniło (kwota i/lub notatka)
function push_notify_edycja(string $osoba, array $old, float $kwota, string $opis, string $skipEndpoint = ''): void
{
    $lines = [];
    $oldK = (float)$old['kwota'];
    $oldO = (string)$old['opis'];
    if (round($oldK, 2) != round($kwota, 2)) {
        $sign = function (float $k): string { return ($k >= 0 ? '+' : '−') . push_fmt(abs($k)); };
        $lines[] = '💰 ' . $sign($oldK) . ' → ' . $sign($kwota) . ' zł';
    }
    if ($oldO !== $opis) {
        $lines[] = $opis === '' ? '📝 notatka usunięta' : "📝 $opis";
    } elseif ($opis !== '') {
        $lines[] = "📝 $opis";
    }
    $lines[] = push_total_line($osoba);
    $title = '✏️ ' . push_icon($osoba) . " $osoba poprawia wpłatę z " . substr((string)$old['created_at'], 0, 10);
    push_safe_send(['title' => $title, 'body' => implode("\n", $lines), 'tag' => 'edycja-' . $old['id']], $skipEndpoint);
}

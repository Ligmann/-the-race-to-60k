# 🏁 Wyścig do 60 000 zł

Prywatna aplikacja do rywalizacji w oszczędzaniu: **Damian 🚀 vs Dawid ✈️** — kto pierwszy
uzbiera 60 000 zł (termin: koniec 2027 roku). Działa w przeglądarce i jako aplikacja na telefonie (PWA).

## Funkcje

- 💸 **Wpłaty i wypłaty** z notatką „za co” — szybkie kwoty (+100 / +500 / +1000), edycja ✏️ i usuwanie (z potwierdzeniem)
- 📊 **Pasek postępu**, procent celu, ile brakuje, ile trzeba odkładać dziennie do końca 2027
- 👑 **Kto prowadzi** — zmieniające się docinki, korona, pasek z wynikiem na telefonie
- ⏳ **Odliczanie** do 31.12.2027
- 🎉 **Ekran zwycięstwa** — puchar, fajerwerki i marsz triumfalny dla pierwszego, kto przekroczy 60 000 zł
- 🔔 **Powiadomienia push** o nowej wpłacie i edycji (Web Push, wymaga HTTPS)
- 📲 **PWA** — instalacja na Androidzie, iPhonie i komputerze, działa też offline (podgląd)
- 🔒 **Logowanie hasłem** — ciasteczko ważne rok, blokada po 5 błędnych próbach

## Dwie wersje backendu

| | Lokalnie (Python) | Hosting OVH (PHP) |
|---|---|---|
| Kod | `app.py` (Flask + SQLite) | `ovh/*.php` (PHP 7.4+, PDO SQLite) |
| Frontend | `templates/` + `static/` | ten sam, renderowany przez `build_ovh.py` |
| Hasło | `auth.json` | `ovh/app/config.php` |
| Push | — | `ovh/push.php` (VAPID + szyfrowanie RFC 8291, bez bibliotek) |

Obie wersje mają te same adresy API: `GET /api/state`, `POST /api/wplata`,
`PUT /api/wplata/<id>`, `DELETE /api/wplata/<id>` oraz (PHP) `/api/push/key|subscribe|unsubscribe`.

## Uruchomienie lokalnie

```bash
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
```

Utwórz `auth.json` (nie trafia do repozytorium — zawiera skrót hasła i klucz sesji):

```bash
.venv/bin/python -c "
import json, getpass, secrets
from werkzeug.security import generate_password_hash
print(json.dumps({'pin_hash': generate_password_hash(getpass.getpass('Hasło: ')),
                  'secret_key': secrets.token_hex(32)}))" > auth.json
chmod 600 auth.json
```

Start:

```bash
.venv/bin/python app.py
```

Komputer: http://127.0.0.1:8060 · telefon w tej samej sieci Wi-Fi: adres wypisany w konsoli.

Podgląd ekranu zwycięstwa bez zmiany danych: `/?wygrana=Damian` (albo `Dawid`).

## Wdrożenie na OVH

```bash
.venv/bin/python build_ovh.py      # buduje dist-ovh/ (za 1. razem pyta o hasło → ovh/app/config.php)
./deploy_ovh.sh                    # podgląd, co jest na serwerze
./deploy_ovh.sh --upload           # wysyłka przez FTP (login/hasło z ~/.netrc)
```

Skrypt **nigdy nie nadpisuje bazy** `app/wyscig.db` na serwerze. Szczegóły: [DEPLOY-OVH.md](DEPLOY-OVH.md).

### Powiadomienia push

Działają tylko przez **HTTPS** (domena z certyfikatem SSL, w OVH: Multisite → SSL).
Klucz VAPID generuje się sam na serwerze w `app/vapid.pem` — nie usuwaj go, bo zapisane telefony
przestaną dostawać powiadomienia. Na iPhonie (iOS 16.4+) powiadomienia działają tylko
w aplikacji dodanej do ekranu początkowego.

## Struktura

```
app.py              wersja Flask (lokalna)
templates/          HTML (index, logowanie)
static/             app.js, style.css, sw.js (service worker), ikony, dźwięki
ovh/                wersja PHP na hosting: api.php, lib.php, push.php, logowanie, .htaccess
ovh/app/            folder prywatny na serwerze (baza, konfiguracja) — zablokowany z przeglądarki
build_ovh.py        buduje paczkę dist-ovh/
deploy_ovh.sh       wysyłka FTP na OVH
```

## Nie trafia do repozytorium

`auth.json`, `ovh/app/config.php`, `*.pem`, `*.db` (wpłaty), `dist-ovh/`, `.venv/` — patrz `.gitignore`.

## Dźwięki

- „One small step” — Neil Armstrong, Apollo 11 (NASA, domena publiczna)
- [Piphat in Wat Khung Taphao](https://commons.wikimedia.org/wiki/File:Piphat_in_Wat_Khung_Taphao.ogg) — Wikimedia Commons, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/), fragment
- Marsz triumfalny z „Aidy” — G. Verdi, United States Marine Band (domena publiczna)

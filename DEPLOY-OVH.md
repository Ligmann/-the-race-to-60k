# Wdrożenie na hosting OVH (PHP)

1. Zbuduj paczkę: `.venv/bin/python build_ovh.py` → folder `dist-ovh/`
2. Panel OVH → **Web Cloud → Hosting → zakładka FTP-SSH**: sprawdź login FTP i serwer
   (np. `ftp.cluster121.hosting.ovh.net`); w razie potrzeby ustaw tam nowe hasło FTP.
3. Wyślij **zawartość** `dist-ovh/` (razem z ukrytymi plikami `.htaccess`!) przez FileZilla do
   **nowego folderu** `www/wyscig/` — nie wrzucaj do samego `www/`, jeśli masz tam inną stronę.
   W FileZilla: Serwer → „Wymuś pokazywanie ukrytych plików”.
4. Panel OVH → zakładka **Informacje ogólne**: wersja PHP musi być **7.4 lub nowsza** (zalecane 8.x).
5. Otwórz `http://ekluuuv.cluster121.hosting.ovh.net/wyscig/` i zaloguj się hasłem.
6. HTTPS (pełna instalacja apki na Androidzie): podepnij domenę w zakładce **Multisite**
   z zaznaczonym SSL, a potem odkomentuj 2 linie wymuszające HTTPS w `.htaccess`.

Aktualizacja: po zmianach w kodzie uruchom ponownie `build_ovh.py` i wyślij pliki jeszcze raz,
**ale nie nadpisuj `app/wyscig.db`** na serwerze (tam są wasze wpłaty — lokalnie tego pliku nie ma).
Zmiana hasła: usuń `ovh/app/config.php`, uruchom `build_ovh.py` (zapyta o nowe hasło), wyślij `app/config.php`.

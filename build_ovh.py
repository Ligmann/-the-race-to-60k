"""Buduje paczkę na hosting OVH (PHP) w folderze dist-ovh/.

Użycie:  .venv/bin/python build_ovh.py
Potem wyślij ZAWARTOŚĆ dist-ovh/ przez FTP do folderu na hostingu (np. www/wyscig/).

Hasło: przy pierwszym uruchomieniu skrypt zapyta o nie i zapisze w ovh/app/config.php
tylko sól + skrót PBKDF2 (nie samo hasło). Kolejne buildy używają tego pliku.
"""
import getpass
import hashlib
import re
import secrets
import shutil
from pathlib import Path

ROOT = Path(__file__).parent
SRC = ROOT / "ovh"
DIST = ROOT / "dist-ovh"
CONFIG = SRC / "app" / "config.php"
ITERATIONS = 100_000  # PBKDF2-SHA256; rozsądnie na hostingu współdzielonym


def make_config():
    pin = getpass.getpass("Hasło do aplikacji: ")
    if not pin or pin != getpass.getpass("Powtórz hasło: "):
        raise SystemExit("Hasła są puste lub się różnią.")
    salt = secrets.token_hex(16)
    pin_hash = hashlib.pbkdf2_hmac("sha256", pin.encode(), salt.encode(), ITERATIONS).hex()
    CONFIG.write_text(
        "<?php\n// Wygenerowane przez build_ovh.py — NIE zawiera hasła, tylko jego skrót.\n"
        "return [\n"
        f"    'salt' => '{salt}',\n"
        f"    'iterations' => {ITERATIONS},\n"
        f"    'pin_hash' => '{pin_hash}',\n"
        f"    'secret' => '{secrets.token_hex(32)}',\n"
        "];\n"
    )
    CONFIG.chmod(0o600)
    print("Zapisano", CONFIG)


def render_templates():
    """Renderuje szablony Jinja z app.py do statycznego HTML z względnymi ścieżkami."""
    import app as flask_app  # noqa: E402  (ładuje konfigurację Flask)

    def rel(html):
        return re.sub(r'(href|src)="/static/', r'\1="static/', html)

    a = flask_app.app
    with a.test_request_context("/"):
        from flask import render_template
        index = render_template("index.html", players=flask_app.PLAYERS, goal=flask_app.GOAL)
        login_ok = render_template("login.html", error=None)
        login_err = render_template("login.html", error="%%ERROR%%")
    return rel(index), rel(login_ok), rel(login_err)


def main():
    if not CONFIG.exists():
        make_config()

    if DIST.exists():
        shutil.rmtree(DIST)
    shutil.copytree(SRC, DIST)
    shutil.copytree(ROOT / "static", DIST / "static")
    shutil.copy(ROOT / "static" / "sw.js", DIST / "sw.js")  # service worker musi leżeć obok index.php

    index, login_ok, login_err = render_templates()
    (DIST / "app" / "index.html").write_text(index)
    (DIST / "app" / "login.html").write_text(login_ok)
    (DIST / "app" / "login_error.html").write_text(login_err)

    files = sorted(p.relative_to(DIST).as_posix() for p in DIST.rglob("*") if p.is_file())
    print(f"Gotowe: {DIST}  ({len(files)} plików)")
    for f in files:
        print("  ", f)


if __name__ == "__main__":
    main()

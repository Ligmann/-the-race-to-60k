"""Wyścig do 60 000 zł — Damian vs Dawid.

Flask + SQLite. Uruchom:  .venv/bin/python app.py  ->  http://127.0.0.1:8060
"""
import json
import mimetypes
import sqlite3
import time
from datetime import datetime, timedelta
from pathlib import Path

from flask import (Flask, g, jsonify, redirect, render_template, request,
                   send_from_directory, session, url_for)
from werkzeug.security import check_password_hash

mimetypes.add_type("audio/mp4", ".m4a")  # część systemów zwraca audio/mp4a-latm
mimetypes.add_type("application/manifest+json", ".webmanifest")

GOAL = 60_000
PLAYERS = ("Damian", "Dawid")
DB_PATH = Path(__file__).with_name("wyscig.db")
# auth.json: hash hasła (nie samo hasło!) + klucz do podpisywania ciasteczek sesji
AUTH = json.loads(Path(__file__).with_name("auth.json").read_text())

app = Flask(__name__)
app.secret_key = AUTH["secret_key"]
app.config.update(
    PERMANENT_SESSION_LIFETIME=timedelta(days=365),  # „pamiętaj logowanie” przez rok
    SESSION_COOKIE_HTTPONLY=True,
    SESSION_COOKIE_SAMESITE="Lax",
    TEMPLATES_AUTO_RELOAD=True,  # zmiany w HTML widać bez restartu serwera
)

# ---------- logowanie ----------
PUBLIC = {"login", "static", "service_worker"}
FAILS = {}            # ip -> (liczba błędnych prób, czas blokady do)
MAX_FAILS, LOCK_SECONDS = 5, 60


@app.before_request
def require_login():
    if request.endpoint in PUBLIC or session.get("ok"):
        return None
    if request.path.startswith("/api/"):
        return jsonify(error="Zaloguj się 🔒"), 401
    return redirect(url_for("login"))


@app.route("/login", methods=["GET", "POST"])
def login():
    error = None
    if request.method == "POST":
        ip = request.remote_addr or "?"
        fails, until = FAILS.get(ip, (0, 0))
        if until > time.time():
            error = f"Za dużo prób 🚨 Odczekaj {int(until - time.time())} s"
        elif check_password_hash(AUTH["pin_hash"], request.form.get("pin", "")):
            FAILS.pop(ip, None)
            session.clear()
            session["ok"] = True
            session.permanent = True
            return redirect(url_for("index"))
        else:
            fails += 1
            if fails >= MAX_FAILS:  # 5 błędów → minuta blokady
                FAILS[ip] = (0, time.time() + LOCK_SECONDS)
                error = f"Za dużo prób 🚨 Odczekaj {LOCK_SECONDS} s"
            else:
                FAILS[ip] = (fails, 0)
                error = f"Złe hasło 🙅 Zostało prób: {MAX_FAILS - fails}"
    return render_template("login.html", error=error)


@app.get("/logout")
def logout():
    session.clear()
    return redirect(url_for("login"))


def get_db():
    if "db" not in g:
        g.db = sqlite3.connect(DB_PATH)
        g.db.row_factory = sqlite3.Row
    return g.db


@app.teardown_appcontext
def close_db(_exc):
    db = g.pop("db", None)
    if db is not None:
        db.close()


def init_db():
    with sqlite3.connect(DB_PATH) as db:
        db.execute(
            """
            CREATE TABLE IF NOT EXISTS wplaty (
                id         INTEGER PRIMARY KEY AUTOINCREMENT,
                osoba      TEXT    NOT NULL,
                kwota      REAL    NOT NULL,
                created_at TEXT    NOT NULL,
                opis       TEXT    NOT NULL DEFAULT ''
            )
            """
        )
        cols = {r[1] for r in db.execute("PRAGMA table_info(wplaty)")}
        if "opis" not in cols:  # migracja starej bazy
            db.execute("ALTER TABLE wplaty ADD COLUMN opis TEXT NOT NULL DEFAULT ''")


def state():
    db = get_db()
    out = {"goal": GOAL, "players": {}}
    for name in PLAYERS:
        rows = db.execute(
            "SELECT id, kwota, opis, created_at FROM wplaty WHERE osoba = ? ORDER BY id DESC",
            (name,),
        ).fetchall()
        out["players"][name] = {
            "total": round(sum(r["kwota"] for r in rows), 2),
            "history": [dict(r) for r in rows],
        }
    return out


@app.route("/")
def index():
    return render_template("index.html", players=PLAYERS, goal=GOAL)


@app.get("/sw.js")
def service_worker():
    # service worker musi być serwowany z "/", żeby obejmował całą aplikację
    resp = send_from_directory(app.static_folder, "sw.js", mimetype="application/javascript")
    resp.headers["Cache-Control"] = "no-cache"
    return resp


@app.get("/api/state")
def api_state():
    return jsonify(state())


OPIS_MAX = 120


def parse_entry(data):
    """Zwraca (kwota, opis, błąd)."""
    try:
        kwota = round(float(str(data.get("kwota", "")).strip().replace(",", ".")), 2)
    except ValueError:
        return None, None, "To nie wygląda na kwotę 🤨"
    if kwota != kwota or kwota == 0 or abs(kwota) > 1_000_000:  # NaN też odpada
        return None, None, "Kwota z kosmosu 🛸"
    opis = " ".join(str(data.get("opis") or "").split())[:OPIS_MAX]
    return kwota, opis, None


@app.post("/api/wplata")
def api_add():
    data = request.get_json(silent=True) or {}
    osoba = data.get("osoba")
    if osoba not in PLAYERS:
        return jsonify(error="Nieznany zawodnik"), 400
    kwota, opis, err = parse_entry(data)
    if err:
        return jsonify(error=err), 400

    db = get_db()
    db.execute(
        "INSERT INTO wplaty (osoba, kwota, opis, created_at) VALUES (?, ?, ?, ?)",
        (osoba, kwota, opis, datetime.now().strftime("%Y-%m-%d %H:%M")),
    )
    db.commit()
    return jsonify(state())


@app.route("/api/wplata/<int:wid>", methods=["PUT", "POST"])
def api_edit(wid):
    kwota, opis, err = parse_entry(request.get_json(silent=True) or {})
    if err:
        return jsonify(error=err), 400
    db = get_db()
    cur = db.execute("UPDATE wplaty SET kwota = ?, opis = ? WHERE id = ?", (kwota, opis, wid))
    db.commit()
    if cur.rowcount == 0:
        return jsonify(error="Nie ma takiego wpisu 🤷"), 404
    return jsonify(state())


@app.delete("/api/wplata/<int:wid>")
def api_delete(wid):
    db = get_db()
    db.execute("DELETE FROM wplaty WHERE id = ?", (wid,))
    db.commit()
    return jsonify(state())


init_db()

def lan_ip():
    import socket
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as sk:
            sk.connect(("10.255.255.255", 1))
            return sk.getsockname()[0]
    except OSError:
        return "127.0.0.1"


if __name__ == "__main__":
    port = 8060
    print(f"\n  Komputer:  http://127.0.0.1:{port}")
    print(f"  Telefon (ta sama sieć Wi-Fi):  http://{lan_ip()}:{port}\n")
    # host 0.0.0.0 = dostępne dla urządzeń w sieci domowej; debug wyłączony ze względów bezpieczeństwa
    app.run(host="0.0.0.0", port=port, debug=False)

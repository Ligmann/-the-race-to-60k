#!/bin/bash
# Wysyła dist-ovh/ na hosting OVH przez FTP (z szyfrowaniem TLS, jeśli serwer je oferuje).
# Login i hasło curl bierze z ~/.netrc — skrypt ich nie zna i nigdzie nie wypisuje.
#
# Użycie:  ./deploy_ovh.sh            -> tylko pokaż, co jest na serwerze (bez zmian)
#          ./deploy_ovh.sh --upload   -> wyślij pliki do www/wyscig/
set -euo pipefail

HOST="ftp.cluster121.hosting.ovh.net"
REMOTE_DIR="www/wyscig"
DIST="$(cd "$(dirname "$0")" && pwd)/dist-ovh"
CURL=(curl --silent --show-error --netrc --ssl --ftp-create-dirs)

if ! grep -q "machine $HOST" ~/.netrc 2>/dev/null; then
  echo "Brak wpisu dla $HOST w ~/.netrc — najpierw dodaj login i hasło FTP." >&2
  exit 1
fi

echo "== Zawartość www/ na serwerze:"
"${CURL[@]}" --list-only "ftp://$HOST/www/" || true
echo "== Zawartość $REMOTE_DIR/ (jeśli istnieje):"
"${CURL[@]}" --list-only "ftp://$HOST/$REMOTE_DIR/" 2>/dev/null || echo "(folder jeszcze nie istnieje)"

[ "${1:-}" = "--upload" ] || { echo; echo "Podgląd zakończony. Wysyłka: ./deploy_ovh.sh --upload"; exit 0; }

cd "$DIST"
count=0
while IFS= read -r -d '' f; do
  rel="${f#./}"
  # bazy z wpłatami NIGDY nie nadpisujemy
  [[ "$rel" == app/wyscig.db* ]] && continue
  "${CURL[@]}" -T "$rel" "ftp://$HOST/$REMOTE_DIR/$rel"
  echo "  ✔ $rel"
  count=$((count + 1))
done < <(find . -type f -print0 | sort -z)
echo "Wysłano $count plików do $REMOTE_DIR/"

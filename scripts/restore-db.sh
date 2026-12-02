#!/usr/bin/env bash
set -euo pipefail

: "${DATABASE_URL:?Falta DATABASE_URL}"

readonly DUMP="${1:-latest.dump}"

if [[ ! -f "$DUMP" ]]; then
  echo "No existe el archivo $DUMP" >&2
  exit 1
fi

pg_restore --clean --if-exists --no-owner --no-privileges --exit-on-error --dbname "$DATABASE_URL" "$DUMP"

echo "Restauración de $DUMP completada"

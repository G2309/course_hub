#!/usr/bin/env bash
set -euo pipefail

: "${DATABASE_URL:?Falta DATABASE_URL}"
: "${RCLONE_REMOTE:?Falta RCLONE_REMOTE}"

readonly KEEP="${BACKUP_KEEP:-5}"
readonly PREFIX="${BACKUP_PREFIX:-course-hub}"
readonly WORKDIR="$(mktemp -d)"
trap 'rm -rf "$WORKDIR"' EXIT

readonly LATEST="$WORKDIR/latest.dump"
readonly STAMP="$PREFIX-$(date -u +%Y%m%dT%H%M%SZ).dump"
readonly SNAPSHOT="$WORKDIR/$STAMP"

pg_dump --format=custom --no-owner --no-privileges --file "$LATEST" "$DATABASE_URL"
cp "$LATEST" "$SNAPSHOT"

prune() {
  local remote="$1"
  local -a copies=()
  local excess index=0

  mapfile -t copies < <(rclone lsf --files-only --include "$PREFIX-*.dump" "$remote" | sort)
  excess=$((${#copies[@]} - KEEP))

  while (( index < excess )); do
    rclone deletefile "$remote/${copies[$index]}"
    index=$((index + 1))
  done
}

upload() {
  local remote="$1"

  rclone copyto "$LATEST" "$remote/latest.dump"
  rclone copyto "$SNAPSHOT" "$remote/$STAMP"
  prune "$remote"
}

upload "$RCLONE_REMOTE"

if [[ -n "${RCLONE_REMOTE_2:-}" ]]; then
  upload "$RCLONE_REMOTE_2"
fi

echo "Respaldo $STAMP generado y subido"

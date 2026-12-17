#!/usr/bin/env bash
set -euo pipefail
umask 077

readonly URI='mongodb://mongodb:27017/chatjar?directConnection=true'
readonly DUMP_URI='mongodb://mongodb:27017/?directConnection=true'
readonly FOLDER=/backups
readonly INTERVAL_HOURS=${BACKUP_INTERVAL_HOURS:-24}
readonly KEEP=${BACKUPS_TO_KEEP:-7}
readonly RETRY_SECONDS=300

# ! Keeping 0 backups would delete each one right after it was made
for value in "$INTERVAL_HOURS" "$KEEP"; do
  if [[ ! "$value" =~ ^[1-9][0-9]{0,4}$ ]]; then
    echo 'BACKUP_INTERVAL_HOURS and BACKUPS_TO_KEEP must be whole numbers from 1 to 99999'
    exit 1
  fi
done

readonly INTERVAL_MINUTES=$((INTERVAL_HOURS * 60))

log() {
  echo "$(date -u +%FT%TZ) $*"
}

has_backup_since() {
  [ -n "$(find "$FOLDER" -name 'chatjar-*.archive.gz' -mmin "-$1")" ]
}

# * The oplog makes every collection stop at the same moment
dump() {
  local file="$FOLDER/$1-$(date -u +%Y-%m-%dT%H-%M-%SZ).archive.gz"
  local output

  if ! output=$(mongodump --uri="$DUMP_URI" --oplog --gzip --archive="$file.part" 2>&1); then
    log "$(tail -n 1 <<<"$output")"
    return 1
  fi

  gzip --test "$file.part" &&
    mv "$file.part" "$file" &&
    log "Saved $(basename "$file")"
}

delete_old() {
  find "$FOLDER" -name 'chatjar-*.archive.gz' | sort -r | tail -n "+$((KEEP + 1))" | xargs -r rm --
}

backup() {
  rm -f "$FOLDER"/*.part
  dump chatjar && delete_old
}

# * Looks at the files, so a restart neither skips nor repeats a backup
schedule() {
  trap 'exit 0' TERM INT

  while true; do
    if ! has_backup_since "$INTERVAL_MINUTES" && ! backup; then
      log "Backup failed, next try in $RETRY_SECONDS seconds"
      sleep "$RETRY_SECONDS" &
    else
      sleep 60 &
    fi

    wait $!
  done
}

restore() {
  local file="$FOLDER/$(basename "${1:-}")"

  if [ ! -f "$file" ]; then
    echo 'Choose one of these:'
    find "$FOLDER" -name '*.archive.gz' -printf '%f\n' | sort
    exit 1
  fi

  # * The name "server" could also belong to another machine in the network
  if getent hosts chatjar-server >/dev/null; then
    echo 'Stop the server first: docker compose stop server'
    exit 1
  fi

  gzip --test "$file"
  dump before-restore
  mongosh "$URI" --quiet --eval 'db.dropDatabase()' >/dev/null
  mongorestore --uri="$DUMP_URI" --gzip --archive="$file" --drop --oplogReplay
  # * Waiting events are from back then, so receivers may have them already
  mongosh "$URI" --quiet --eval 'db.webhook_deliveries.deleteMany({})' >/dev/null
  log "Restored $(basename "$file")"
}

case "${1:-}" in
  schedule) schedule ;;
  now) backup ;;
  restore) restore "${2:-}" ;;
  check) has_backup_since "$((INTERVAL_MINUTES * 2))" ;;
  *) echo 'Use: now, restore <file>' && exit 1 ;;
esac

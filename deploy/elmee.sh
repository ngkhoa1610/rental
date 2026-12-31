#!/usr/bin/env bash
# Runs the shop on one server. Usage: elmee.sh COMMAND
#   deploy RELEASE            back up, migrate, test the release, then switch to it
#   backup                    dump, restore-test, encrypt, upload
#   watch                     repair stopped or stuck parts; run every minute
#   maintenance               delete expired sessions and tokens; run daily
#   rebuild KEY_FILE [NAME]   fill an EMPTY server from the newest (or named) backup
#   unblock MIGRATION         after a failed migration changed nothing, allow the next deploy
#   status
set -euo pipefail
umask 077

here=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
export ELMEE_HOME=${ELMEE_HOME:-/opt/elmee}
project=${ELMEE_PROJECT:-elmee}
rclone_image=rclone/rclone:1.76.1
work=""

say() { printf '%s %s\n' "$(date -u +%FT%TZ)" "$*"; }
alert() {
  say "ALERT: $*" | tee -a "$ELMEE_HOME/alerts.log" >&2
  [[ -z ${ALERT_URL:-} ]] ||
    curl -fsS -m 10 -d "Elmee: $*" "$ALERT_URL" >/dev/null || say "Alert not delivered" >&2
}
fail() {
  alert "$*"
  exit 1
}
# At most one alert per subject every six hours.
alert_once() {
  local stamp="$ELMEE_HOME/.alerted-$1"
  [[ -n $(find "$stamp" -mmin -360 2>/dev/null) ]] && return
  touch "$stamp"
  alert "$2"
}
cleanup() {
  [[ -z $work ]] || rm -rf "$work"
}
trap cleanup EXIT

load() {
  [[ -f $ELMEE_HOME/$1 ]] || { say "Missing $ELMEE_HOME/$1" >&2; exit 1; }
  # Only backup.env is read as shell. server.env is left to Docker Compose.
  set -a
  # shellcheck source=/dev/null
  . "$ELMEE_HOME/$1"
  set +a
}
current() { cat "$ELMEE_HOME/release" 2>/dev/null || true; }
dc() {
  RELEASE=${RELEASE:-$(current)} docker compose -p "$project" \
    --env-file "$ELMEE_HOME/server.env" -f "$here/compose.yaml" "$@"
}
sql() { dc exec -T db psql -v ON_ERROR_STOP=1 -U elmee -d "${2:-elmee}" -Atc "$1"; }
orders() { sql 'SELECT count(*) FROM "RentalOrder"' "${1:-elmee}"; }
store() {
  local names
  mapfile -t names < <(compgen -e | grep '^RCLONE_CONFIG_' || true)
  # shellcheck disable=SC2086
  docker run --rm -i --user "$(id -u):$(id -g)" ${RCLONE_DOCKER_ARGS:-} \
    "${names[@]/#/-e}" "$rclone_image" --config /dev/null --retries 3 "$@"
}
healthy() {
  local id=$1 tries=${2:-60} state
  while ((tries-- > 0)); do
    state=$(docker inspect -f '{{.State.Status}} {{.State.Health.Status}}' "$id" 2>/dev/null) || return 1
    [[ $state == "running healthy" ]] && return 0
    [[ $state == "running starting" ]] || return 1
    sleep 1
  done
  return 1
}

backup() {
  local name before after restored sum
  work=$(mktemp -d)
  name="elmee-$(date -u +%Y%m%dT%H%M%SZ).tar.age"
  before=$(orders)
  dc exec -T db pg_dump -U elmee -d elmee -Fc >"$work/db.dump"
  after=$(orders)

  # A backup counts only once it has been restored.
  sql 'DROP DATABASE IF EXISTS restore_check' postgres >/dev/null
  sql 'CREATE DATABASE restore_check' postgres >/dev/null
  dc exec -T db pg_restore -U elmee -d restore_check --exit-on-error <"$work/db.dump"
  restored=$(orders restore_check)
  sql 'DROP DATABASE restore_check' postgres >/dev/null
  ((restored >= before && restored <= after)) || {
    say "Restore test found $restored orders, expected $before to $after" >&2
    return 1
  }

  cp "$ELMEE_HOME/server.env" "$ELMEE_HOME/release" "$work/"
  tar -C "$work" -cf - db.dump server.env release | age -r "$AGE_RECIPIENT" -o "$work/out.age"
  sum=$(sha256sum <"$work/out.age")
  store rcat "$BACKUP_PATH/$name" <"$work/out.age"
  [[ $(store cat "$BACKUP_PATH/$name" | sha256sum) == "$sum" ]] || {
    say "The uploaded copy differs" >&2
    return 1
  }
  # Runs only after a good upload, so failing backups never empty the store.
  store delete "$BACKUP_PATH" --include 'elmee-*.tar.age' --min-age "${KEEP_DAYS:-30}d"
  touch "$ELMEE_HOME/.last-backup"
  say "Backup $name: $restored orders, restore tested"
}

deploy() {
  local next=$1 old candidate="$project-candidate" kind
  [[ $next =~ ^[A-Za-z0-9_][A-Za-z0-9_.-]{0,127}$ ]] || fail "Bad release name"
  old=$(current)
  for kind in web ops; do
    docker image inspect "$IMAGE-$kind:$next" >/dev/null 2>&1 ||
      docker pull -q "$IMAGE-$kind:$next" >/dev/null || fail "Release $next: cannot download $kind"
  done
  if [[ -z $old ]]; then
    RELEASE=$next dc up -d --wait db || fail "Database did not start"
  else
    bash "$here/elmee.sh" _backup || fail "Release $next stopped: backup failed. The site still runs $old"
  fi

  RELEASE=$next dc run --rm -T ops npm run --silent db:default ||
    fail "Release $next stopped: migration failed. The site still runs ${old:-nothing}"

  # Try the release beside the live one. Visitors cannot reach it yet.
  docker rm -f "$candidate" >/dev/null 2>&1 || true
  RELEASE=$next dc run -d --no-deps --name "$candidate" web >/dev/null || true
  if ! healthy "$candidate"; then
    docker logs --tail 20 "$candidate" >&2 || true
    docker rm -f "$candidate" >/dev/null 2>&1 || true
    fail "Release $next stopped: it does not start correctly. The site still runs ${old:-nothing}"
  fi
  docker rm -f "$candidate" >/dev/null

  if ! RELEASE=$next dc up -d --no-deps --wait --wait-timeout 60 web; then
    [[ -z $old ]] || RELEASE=$old dc up -d --no-deps --wait --wait-timeout 60 web ||
      fail "Release $next failed and $old did not come back. The site is DOWN"
    fail "Release $next failed after the switch. The site is back on ${old:-nothing}"
  fi
  printf '%s\n' "$next" >"$ELMEE_HOME/release"
  RELEASE=$next dc up -d caddy
  [[ -z $old || $old == "$next" ]] || printf '%s\n' "$old" >"$ELMEE_HOME/previous"
  prune_images
  say "Release $next is live"
}

# Keeps the live and the previous release: a 20 GB disk holds only a few.
prune_images() {
  local ref keep
  keep=" $(current) $(cat "$ELMEE_HOME/previous" 2>/dev/null || true) "
  while read -r ref; do
    [[ $keep == *" ${ref##*:} "* ]] || docker rmi "$ref" >/dev/null 2>&1 || true
  done < <(docker images --format '{{.Repository}}:{{.Tag}}' | grep -E "^$IMAGE-(web|ops):" || true)
}

watch() {
  local name id used
  for name in db web caddy; do
    id=$(dc ps -aq "$name")
    if [[ -z $id || $(docker inspect -f '{{.State.Status}}' "$id") != running ]]; then
      dc up -d --no-deps "$name" >/dev/null 2>&1 || true
      alert "$name was stopped and has been started"
    elif [[ $(docker inspect -f '{{if .State.Health}}{{.State.Health.Status}}{{end}}' "$id") == unhealthy ]]; then
      dc restart -t 5 "$name" >/dev/null 2>&1 || true
      alert "$name did not answer and has been restarted"
    fi
  done
  used=$(df --output=pcent "$ELMEE_HOME" | tail -1 | tr -dc 0-9)
  ((used < 80)) || alert_once disk "disk is $used% full"
  [[ -n $(find "$ELMEE_HOME/.last-backup" -mmin -420 2>/dev/null) ]] ||
    alert_once backup "no good backup in the last 7 hours"
}

rebuild() {
  local key=$1 name=${2:-}
  [[ -r $key ]] || { say "Cannot read the key file" >&2; exit 1; }
  if [[ -e $ELMEE_HOME/release ]] || docker volume inspect "${project}_db-data" >/dev/null 2>&1; then
    say "This server already holds a shop. rebuild only fills an empty one." >&2
    exit 1
  fi
  [[ -n $name ]] || name=$(store lsf "$BACKUP_PATH" --include 'elmee-*.tar.age' | sort | tail -1)
  [[ -n $name ]] || fail "No backup found"
  work=$(mktemp -d)
  store cat "$BACKUP_PATH/$name" | age -d -i "$key" | tar -C "$work" -xf - db.dump server.env release ||
    fail "Cannot open $name. Is this the right key file?"
  cp "$work/server.env" "$ELMEE_HOME/server.env"
  RELEASE=$(<"$work/release")
  export RELEASE
  for kind in web ops; do
    docker image inspect "$IMAGE-$kind:$RELEASE" >/dev/null 2>&1 || docker pull -q "$IMAGE-$kind:$RELEASE" >/dev/null
  done
  dc up -d --wait db
  dc exec -T db pg_restore -U elmee -d elmee --exit-on-error --single-transaction <"$work/db.dump"
  dc up -d --wait web
  cp "$work/release" "$ELMEE_HOME/release"
  dc up -d caddy
  touch "$ELMEE_HOME/.last-backup"
  say "Rebuilt from $name: release $RELEASE, $(orders) orders"
}

command=${1:-}
shift || true
case $command in
deploy | backup | watch | maintenance | rebuild | unblock | status | _backup) ;;
*)
  sed -n '2,10s/^# \{0,1\}//p' "${BASH_SOURCE[0]}"
  exit 2
  ;;
esac
load backup.env
if [[ $command != _backup && $command != status ]]; then
  exec 9>"$ELMEE_HOME/.lock"
  # watch must not restart parts that a deploy is replacing.
  if [[ $command == watch ]]; then flock -n 9 || exit 0; else flock -w 600 9 || fail "$command: another task is still running"; fi
fi
case $command in
deploy) deploy "${1:?Name the release}" ;;
backup) bash "$here/elmee.sh" _backup || fail "Backup failed" ;;
_backup) backup ;;
watch) watch ;;
maintenance) dc run --rm -T ops npm run --silent db:maintenance || fail "Maintenance failed" ;;
rebuild) rebuild "${1:?Name the file holding the age private key}" "${2:-}" ;;
unblock) dc run --rm -T ops npx prisma migrate resolve --rolled-back "${1:?Name the migration}" ;;
status)
  say "Release: $(current), previous: $(cat "$ELMEE_HOME/previous" 2>/dev/null || echo none)"
  dc ps --format 'table {{.Service}}\t{{.Status}}'
  ;;
esac

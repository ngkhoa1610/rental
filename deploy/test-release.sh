#!/usr/bin/env bash
# Runs one built release through the server kit on a throwaway shop, then removes it.
# Usage: test-release.sh IMAGE RELEASE. Needs Docker, age, ports 8080 and 8443, no other setup.
set -euo pipefail

here=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
ELMEE_HOME=$(mktemp -d)
export ELMEE_HOME ELMEE_PROJECT=elmee-test HTTP_PORT=8080 HTTPS_PORT=8443
elmee=(bash "$here/elmee.sh")
compose=(env "RELEASE=$2" "IMAGE=$1" docker compose -p elmee-test --env-file "$ELMEE_HOME/server.env"
  -f "$here/compose.yaml" --profile ops)
cleanup() {
  docker rm -f elmee-test-candidate >/dev/null 2>&1 || true
  "${compose[@]}" down -v --remove-orphans >/dev/null 2>&1 || true
  docker rmi "$1:web-$2-next" "$1:ops-$2-next" >/dev/null 2>&1 || true
  rm -rf "$ELMEE_HOME"
}
trap 'cleanup "$1" "$2"' EXIT

sed -e "s/^SITE_ADDRESS=/&shop.localhost/; s#^APP_ORIGIN=#&https://shop.localhost#" \
  -e "s/^WWW_ADDRESS=/&www.shop.localhost/; s/^POSTGRES_PASSWORD=/&$(openssl rand -hex 16)/" \
  -e "s/^AUTH_SECRET=/&$(openssl rand -hex 32)/" "$here/server.env.example" >"$ELMEE_HOME/server.env"
# Backups go to a folder instead of Backblaze.
mkdir "$ELMEE_HOME/store"
age-keygen -o "$ELMEE_HOME/key" 2>/dev/null
cat >"$ELMEE_HOME/backup.env" <<CONF
IMAGE=$1
AGE_RECIPIENT=$(age-keygen -y "$ELMEE_HOME/key")
BACKUP_PATH=store:/data
RCLONE_CONFIG_STORE_TYPE=local
RCLONE_DOCKER_ARGS="-v $ELMEE_HOME/store:/data"
CONF

"${elmee[@]}" deploy "$2"

visit() { curl -ksS --retry 5 --retry-all-errors -m 20 --resolve "*:8443:127.0.0.1" "$@"; }
expect() {
  [[ $2 == *"$3"* ]] || {
    printf 'FAIL %s\nGot: %.500s\n' "$1" "$2" >&2
    exit 1
  }
  echo "PASS $1"
}
site=https://shop.localhost:8443
expect "health" "$(visit "$site/api/health")" '"status":"ok"'
expect "home page" "$(visit "$site/")" "</html>"
expect "static files" "$(visit -o /dev/null -w '%{http_code}' "$site/images/elmee-share.jpg")" 200
expect "photo resizing" "$(visit -o /dev/null -w '%{http_code} %{content_type}' -H 'Accept: image/webp' "$site/_next/image?url=%2Fimages%2Felmee-share.jpg&w=640&q=75")" "200 image/webp"
expect "trial is closed to Google" "$(visit -I "$site/")" "noindex, nofollow"
expect "www forwards" "$(visit -I "https://www.shop.localhost:8443/products?a=1")" "location: https://shop.localhost/products?a=1"
"${elmee[@]}" maintenance >/dev/null
echo "PASS maintenance"
printf '%s\n%s\n' sample-data-password sample-data-password | "${elmee[@]}" sample-data >/dev/null
echo "PASS sample data"
expect "sample product page" "$(visit "$site/products")" 'href="/products/'
products=$(visit "$site/products" | grep -o 'href="/products/[^"?]*' | sort -u)

echo "== Second release, then back"
for kind in web ops; do docker tag "$1:$kind-$2" "$1:$kind-$2-next"; done
"${elmee[@]}" deploy "$2-next"
expect "second release" "$("${elmee[@]}" status)" "Bản đang chạy:   $2-next"
"${elmee[@]}" rollback
expect "rollback" "$("${elmee[@]}" status)" "Bản đang chạy:   $2"$'\n'

echo "== Real shop"
sed -i 's/^SHOP_MODE=trial/SHOP_MODE=live/' "$ELMEE_HOME/server.env"
"${elmee[@]}" restart
headers=$(visit -I "$site/")
[[ $headers != *nofollow* ]] || { echo "FAIL the real shop still has the header of a trial" >&2; exit 1; }
refusal=$(printf '%s\n%s\n' sample-data-password sample-data-password | "${elmee[@]}" sample-data 2>&1 || true)
expect "sample data refused" "$refusal" "SHOP_MODE=trial"
echo "PASS real shop: no trial header"

echo "== Machine lost, rebuilt from the backup"
"${elmee[@]}" backup
"${compose[@]}" down -v >/dev/null 2>&1
rm "$ELMEE_HOME/release" "$ELMEE_HOME/previous" "$ELMEE_HOME/server.env"
if "${elmee[@]}" rebuild "$ELMEE_HOME/backup.env" >/dev/null 2>&1; then
  echo "FAIL rebuilt with a wrong key" >&2
  exit 1
fi
"${elmee[@]}" rebuild "$ELMEE_HOME/key"
[[ $(visit "$site/products" | grep -o 'href="/products/[^"?]*' | sort -u) == "$products" ]] || {
  echo "FAIL products differ after the rebuild" >&2
  exit 1
}
echo "PASS rebuild: same products"

size=$(docker image inspect -f '{{.Size}}' "$1:web-$2" "$1:ops-$2" | awk '{s+=$1} END{print int(s/1000000)}')
((size < 1500)) || { echo "FAIL the two images take $size MB, the limit is 1500" >&2; exit 1; }
echo "PASS size: $size MB"

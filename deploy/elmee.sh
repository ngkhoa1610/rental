#!/usr/bin/env bash
# Chạy shop trên một máy chủ. Cách dùng: elmee LỆNH
#
#   status                        xem bản đang chạy, RAM, ổ đĩa, lần sao lưu gần nhất
#   deploy BẢN                    sao lưu, cập nhật database, thử bản mới rồi mới đổi
#   rollback                      quay lại bản web trước đó
#   restart                       áp dụng thay đổi trong server.env
#   backup                        sao lưu ngay, thử khôi phục, mã hóa, gửi đi
#   rebuild FILE_KHÓA [TÊN]       dựng lại shop trên máy TRỐNG từ bản sao lưu
#
#   admin EMAIL "TÊN" [--replace-admin]   tạo tài khoản Admin
#   password EMAIL                đặt lại mật khẩu cho Admin hoặc nhân viên
#   test-email EMAIL              gửi một thư thử
#   test-alert                    gửi một cảnh báo thử về điện thoại
#   sample-data                   nạp sản phẩm và tài khoản mẫu, chỉ cho bản thử
#   connect-backblaze             tạo kho sao lưu trên Backblaze và nối vào máy này
#   lock-ssh                      tắt đăng nhập máy chủ bằng mật khẩu
#
#   watch, maintenance            máy tự chạy theo lịch
#   unblock MIGRATION             cho deploy tiếp sau khi một migration lỗi và chưa đổi gì
set -euo pipefail
umask 077

self=$(readlink -f "${BASH_SOURCE[0]}")
here=$(dirname "$self")
export ELMEE_HOME=${ELMEE_HOME:-/opt/elmee}
project=${ELMEE_PROJECT:-elmee}
rclone_image=rclone/rclone:1.76.1
work=""
candidate=""
unfinished_rebuild=""
# Part of Caddy's settings, so a changed Caddyfile replaces the running Caddy.
CADDYFILE_VERSION=$(sha256sum "$here/Caddyfile" | cut -c1-16)
export CADDYFILE_VERSION

say() { printf '%s %s\n' "$(date '+%d/%m %H:%M:%S')" "$*"; }
# For mistakes in how a command was used. Nothing is wrong with the shop, so no alert.
stop() {
  printf '%s\n' "$*" >&2
  exit 1
}
send() {
  curl -fsS -m 10 -H "Title: Elmee" -H "Priority: ${2:-high}" --data-binary "$1" "$ALERT_URL" >/dev/null
}
alert() {
  say "CẢNH BÁO: $*" | tee -a "$ELMEE_HOME/alerts.log" >&2
  [[ -z ${ALERT_URL:-} ]] || send "$*" || {
    say "Không gửi được cảnh báo tới điện thoại" >&2
    return 1
  }
}
fail() {
  alert "$*" || true
  exit 1
}
# At most one alert per subject every six hours, then one message once it is over.
alert_once() {
  local stamp="$ELMEE_HOME/.alerted-$1"
  [[ -z $(find "$stamp" -mmin -360 2>/dev/null) ]] || return 0
  # Not marked as told until it was: the next check tries again.
  ! alert "$2" || touch "$stamp"
}
over() {
  [[ -e $ELMEE_HOME/.alerted-$1 ]] || return 0
  rm -f "$ELMEE_HOME/.alerted-$1"
  say "ĐÃ ỔN: $2" >>"$ELMEE_HOME/alerts.log"
  [[ -z ${ALERT_URL:-} ]] || send "Đã ổn: $2" default || true
}
cleanup() {
  [[ -z $work ]] || rm -rf "$work"
  [[ -z $candidate ]] || docker rm -f "$candidate" >/dev/null 2>&1 || true
  # rebuild started on an empty server, so everything here came from the backup.
  if [[ -n $unfinished_rebuild ]]; then
    say "Dựng lại chưa xong. Đang dọn máy về trạng thái trống để chạy lại được" >&2
    dc down -v >/dev/null 2>&1 || true
  fi
}
trap cleanup EXIT

load() {
  [[ -f $ELMEE_HOME/$1 ]] || stop "Thiếu file $ELMEE_HOME/$1. Chạy setup.sh trước."
  # Only backup.env is read as shell. server.env is left to Docker Compose.
  set -a
  # shellcheck source=/dev/null
  . "$ELMEE_HOME/$1"
  set +a
}
# One value of server.env, without running the file.
setting() { sed -n "s/^$1=//p" "$ELMEE_HOME/server.env" | tail -1 | sed "s/^'\(.*\)'\$/\1/; s/^\"\(.*\)\"\$/\1/"; }
save_setting() {
  local file="$ELMEE_HOME/backup.env" next
  next=$(mktemp "$ELMEE_HOME/.backup.env.XXXXXX")
  grep -v "^$1=" "$file" >"$next" || true
  printf "%s='%s'\n" "$1" "$2" >>"$next"
  mv "$next" "$file"
}
current() { cat "$ELMEE_HOME/release" 2>/dev/null || true; }
previous() { cat "$ELMEE_HOME/previous" 2>/dev/null || true; }
need_release() { [[ -n $(current) ]] || stop "Máy này chưa có bản web nào. Chạy: elmee deploy BẢN"; }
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
  local id=$1 tries=${2:-90} state
  while ((tries-- > 0)); do
    state=$(docker inspect -f '{{.State.Status}} {{.State.Health.Status}}' "$id" 2>/dev/null) || return 1
    [[ $state == "running healthy" ]] && return 0
    [[ $state == "running starting" ]] || return 1
    sleep 1
  done
  return 1
}

check_settings() {
  local name
  for name in SITE_ADDRESS APP_ORIGIN POSTGRES_PASSWORD AUTH_SECRET; do
    [[ -n $(setting "$name") ]] || stop "$name trong $ELMEE_HOME/server.env đang trống."
  done
  [[ $(setting APP_ORIGIN) == "https://$(setting SITE_ADDRESS)" ]] ||
    stop "APP_ORIGIN phải đúng bằng https:// cộng SITE_ADDRESS. Lệch nhau thì không ai đăng nhập được."
  [[ $(setting WWW_ADDRESS) != "$(setting SITE_ADDRESS)" ]] || stop "WWW_ADDRESS phải khác SITE_ADDRESS."
  [[ $(setting SHOP_MODE) =~ ^(trial|live)$ ]] || stop "SHOP_MODE chỉ nhận trial (bản thử) hoặc live (bản thật)."
  # The password becomes part of a web address, where other characters would break it.
  [[ $(setting POSTGRES_PASSWORD) =~ ^[A-Za-z0-9_-]+$ ]] || stop "POSTGRES_PASSWORD chỉ dùng chữ không dấu, số, _ và -."
}

backup() {
  local name before after restored sum
  [[ -n ${AGE_RECIPIENT:-} ]] || { say "AGE_RECIPIENT trong backup.env đang trống" >&2; return 1; }
  [[ -n ${BACKUP_PATH:-} ]] || { say "Chưa nối kho sao lưu. Chạy: elmee connect-backblaze" >&2; return 1; }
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
    say "Khôi phục thử ra $restored đơn, đúng ra phải từ $before đến $after" >&2
    return 1
  }

  cp "$ELMEE_HOME/server.env" "$ELMEE_HOME/release" "$work/"
  tar -C "$work" -cf - db.dump server.env release | age -r "$AGE_RECIPIENT" -o "$work/out.age"
  sum=$(sha256sum <"$work/out.age")
  store rcat "$BACKUP_PATH/$name" <"$work/out.age"
  [[ $(store cat "$BACKUP_PATH/$name" | sha256sum) == "$sum" ]] || {
    say "Bản tải lên khác bản gốc" >&2
    return 1
  }
  touch "$ELMEE_HOME/.last-backup"
  say "Đã sao lưu $name: $restored đơn, đã khôi phục thử"
  # Runs only after a good upload, so failing backups never empty the store. Backblaze
  # only hides the old copies, and removes them for good a week later.
  if store delete "$BACKUP_PATH" --include 'elmee-*.tar.age' --min-age "${KEEP_DAYS:-30}d"; then
    over cleaning "đã dọn được các bản sao lưu cũ"
  else
    alert_once cleaning "Không dọn được bản sao lưu quá ${KEEP_DAYS:-30} ngày. Bản mới vẫn an toàn. Việc cần làm: nhờ Claude kiểm tra kho Backblaze."
  fi
}

download() {
  local kind
  for kind in web ops; do
    docker image inspect "$IMAGE:$kind-$1" >/dev/null 2>&1 || docker pull -q "$IMAGE:$kind-$1" >/dev/null || return 1
  done
}

# Tries a release beside the live one, then switches. Visitors see it only once it works.
switch_to() {
  local next=$1 old=$2
  candidate="$project-candidate"
  docker rm -f "$candidate" >/dev/null 2>&1 || true
  RELEASE=$next dc run -d --no-deps --name "$candidate" web >/dev/null || true
  if ! healthy "$candidate"; then
    docker logs --tail 20 "$candidate" >&2 || true
    docker rm -f "$candidate" >/dev/null 2>&1 || true
    fail "Bản $next không khởi động đúng nên chưa được dùng. Web vẫn chạy bản ${old:-(chưa có)}. Việc cần làm: báo Claude sửa bản $next."
  fi
  docker rm -f "$candidate" >/dev/null
  candidate=""

  if ! RELEASE=$next dc up -d --no-deps --wait --wait-timeout 90 web; then
    [[ -z $old ]] || RELEASE=$old dc up -d --no-deps --wait --wait-timeout 90 web ||
      fail "WEB ĐANG NGỪNG. Bản $next lỗi và bản $old không lên lại được. Việc cần làm: nhờ Claude vào máy chủ ngay."
    fail "Bản $next lỗi ngay sau khi đổi. Web đã quay lại bản ${old:-(chưa có)}. Việc cần làm: báo Claude sửa bản $next."
  fi
  if [[ -z $old ]]; then touch "$ELMEE_HOME/.first-deploy"; elif [[ $old != "$next" ]]; then
    printf '%s\n' "$old" >"$ELMEE_HOME/previous"
  fi
  printf '%s\n' "$next" >"$ELMEE_HOME/release"
  RELEASE=$next dc up -d caddy ||
    fail "Bản $next đã chạy nhưng cổng vào web (Caddy) không lên, khách chưa vào được. Việc cần làm: nhờ Claude vào máy chủ ngay."
}

deploy() {
  local next=$1 old free
  [[ $next =~ ^[A-Za-z0-9_][A-Za-z0-9_.-]{0,99}$ ]] || stop "Tên bản không hợp lệ. Ví dụ đúng: r128"
  check_settings
  old=$(current)
  free=$(df --output=avail -BM "$ELMEE_HOME" | tail -1 | tr -dc 0-9)
  ((free >= 3000)) || stop "Ổ đĩa chỉ còn $free MB trống, cần ít nhất 3000 MB để đưa bản mới lên."
  download "$next" || fail "Không tải được bản $next. Web vẫn chạy bản ${old:-(chưa có)}. Việc cần làm: xem lại số bản, và gói elmee trên GitHub đã để công khai chưa."
  if [[ -z $old ]]; then
    RELEASE=$next dc up -d --wait db || fail "Database không khởi động. Việc cần làm: nhờ Claude vào máy chủ xem."
  else
    bash "$self" _backup || fail "Chưa đưa bản $next lên vì sao lưu lỗi. Web vẫn chạy bản $old. Việc cần làm: chạy elmee backup để xem lỗi."
    # Security fixes of PostgreSQL 17 and Caddy. Without a newer image nothing restarts.
    dc pull -q --policy always db caddy || say "Chưa tải được bản vá của PostgreSQL và Caddy, dùng bản đang có" >&2
    dc up -d --wait db || fail "Database không lên lại sau khi vá. Việc cần làm: nhờ Claude vào máy chủ ngay."
  fi

  RELEASE=$next dc run --rm -T ops npm run --silent db:default ||
    fail "Chưa đưa bản $next lên vì cập nhật database lỗi. Web vẫn chạy bản ${old:-(chưa có)}. Việc cần làm: gửi dòng lỗi phía trên cho Claude."

  switch_to "$next" "$old"
  prune_images
  say "Bản $next đang chạy"
}

# The database keeps its newer structure: migrations must let the release before them work.
rollback() {
  local old next
  old=$(current)
  next=$(previous)
  [[ -n $next && $next != "$old" ]] || stop "Không có bản trước để quay lại."
  download "$next" || fail "Không tải được bản $next. Web vẫn chạy bản $old."
  switch_to "$next" "$old"
  say "Đã quay lại bản $next. Đơn hàng giữ nguyên"
}

# Keeps the live and the previous release: a 20 GB disk holds only a few.
prune_images() {
  local ref tag keep
  keep=" $(current) $(previous) "
  while read -r ref; do
    tag=${ref##*:}
    [[ $keep == *" ${tag#*-} "* ]] || docker rmi "$ref" >/dev/null 2>&1 || true
  done < <(docker images --format '{{.Repository}}:{{.Tag}}' | grep -E "^$IMAGE:(web|ops)-" || true)
  # What the updates of PostgreSQL and Caddy leave behind.
  docker image prune -f >/dev/null || true
}

memory_used() { awk '/^MemTotal/{t=$2} /^MemAvailable/{a=$2} END{print int((t-a)*100/t)}' /proc/meminfo; }
disk_used() { df --output=pcent "$ELMEE_HOME" | tail -1 | tr -dc 0-9; }
# True while a condition has held for five checks in a row, so one busy minute is not an alert.
lasting() {
  local file="$ELMEE_HOME/.count-$1" count=0
  if ! (($2)); then
    rm -f "$file"
    return 1
  fi
  count=$(($(cat "$file" 2>/dev/null || echo 0) + 1))
  echo "$count" >"$file"
  ((count >= 5))
}

watch() {
  local name title id used cores load
  [[ -n $(current) ]] || return 0
  for name in db web caddy; do
    case $name in
    db) title="Database" ;;
    web) title="Web" ;;
    caddy) title="Cổng vào web (Caddy)" ;;
    esac
    # Not `compose ps`: it also lists the temporary containers of a deploy.
    id=$(docker ps -aq --filter "label=com.docker.compose.project=$project" \
      --filter "label=com.docker.compose.service=$name" --filter "label=com.docker.compose.oneoff=False" | head -1)
    if [[ -z $id || $(docker inspect -f '{{.State.Status}}' "$id") != running ]]; then
      dc up -d --no-deps "$name" >/dev/null 2>&1 || true
      alert_once "down-$name" "$title đã dừng, máy vừa tự bật lại. Việc cần làm: mở web xem thử. Sau 5 phút vẫn không vào được thì nhờ Claude."
    elif [[ $(docker inspect -f '{{if .State.Health}}{{.State.Health.Status}}{{end}}' "$id") == unhealthy ]]; then
      dc restart -t 5 "$name" >/dev/null 2>&1 || true
      alert_once "down-$name" "$title bị treo, máy vừa khởi động lại phần này. Việc cần làm: mở web xem thử. Sau 5 phút vẫn không vào được thì nhờ Claude."
    elif [[ $(docker inspect -f '{{if .State.Health}}{{.State.Health.Status}}{{end}}' "$id") != starting ]]; then
      over "down-$name" "$title đang chạy bình thường"
    fi
  done

  used=$(disk_used)
  if ((used >= 80)); then
    alert_once disk "Ổ đĩa đã đầy $used%. Đầy 100% thì web không nhận được đơn. Việc cần làm: nhờ Claude dọn máy trong hôm nay."
  else
    over disk "ổ đĩa còn trống, đang dùng $used%"
  fi

  used=$(memory_used)
  if lasting memory "$((used >= 90))"; then
    alert_once memory "RAM đã dùng $used% suốt 5 phút, web có thể chậm. Việc cần làm: báo Claude. Bị nhiều lần thì cân nhắc nâng gói máy."
  elif ((used < 85)); then
    over memory "RAM đang dùng $used%"
  fi

  cores=$(nproc)
  load=$(awk '{print int($1*100)}' /proc/loadavg)
  if lasting cpu "$((load >= cores * 200))"; then
    alert_once cpu "CPU quá tải suốt 5 phút, web có thể chậm. Việc cần làm: báo Claude. Bị nhiều lần thì cân nhắc nâng gói máy."
  elif ((load < cores * 100)); then
    over cpu "CPU đã bớt tải"
  fi

  if [[ -n $(find "$ELMEE_HOME/.last-backup" "$ELMEE_HOME/.first-deploy" -mmin -420 2>/dev/null) ]]; then
    over backup "đã sao lưu lại được"
  else
    alert_once backup "Hơn 7 giờ chưa có bản sao lưu nào thành công. Web vẫn chạy. Việc cần làm: nhờ Claude chạy elmee backup để xem lỗi."
  fi
}

rebuild() {
  local key=$1 name=${2:-}
  [[ -r $key ]] || stop "Không đọc được file khóa $key"
  if [[ -e $ELMEE_HOME/release ]] || docker volume inspect "${project}_db-data" >/dev/null 2>&1; then
    stop "Máy này đang có dữ liệu shop. rebuild chỉ chạy trên máy trống."
  fi
  [[ -n $name ]] || name=$(store lsf "$BACKUP_PATH" --include 'elmee-*.tar.age' | sort | tail -1)
  [[ -n $name ]] || stop "Không tìm thấy bản sao lưu nào."
  work=$(mktemp -d)
  store cat "$BACKUP_PATH/$name" | age -d -i "$key" | tar -C "$work" -xf - db.dump server.env release ||
    stop "Không mở được $name. File khóa có đúng không?"
  RELEASE=$(<"$work/release")
  export RELEASE
  download "$RELEASE" || stop "Không tải được bản $RELEASE."
  cp "$work/server.env" "$ELMEE_HOME/server.env"
  unfinished_rebuild=yes
  dc up -d --wait db
  dc exec -T db pg_restore -U elmee -d elmee --exit-on-error --single-transaction <"$work/db.dump"
  dc up -d --wait web
  cp "$work/release" "$ELMEE_HOME/release"
  unfinished_rebuild=""
  dc up -d caddy
  touch "$ELMEE_HOME/.first-deploy"
  say "Đã dựng lại từ $name: bản $RELEASE, $(orders) đơn"
  say "Nhớ xóa file khóa khỏi máy này: shred -u '$key'"
}

sample_data() {
  local again
  [[ $(setting SHOP_MODE) == trial ]] || stop "Chỉ nạp dữ liệu mẫu khi SHOP_MODE=trial. Máy này là bản thật."
  read -rsp "Mật khẩu chung cho ba tài khoản mẫu, từ 15 ký tự: " SEED_ACCOUNT_PASSWORD
  echo
  ((${#SEED_ACCOUNT_PASSWORD} >= 15)) || stop "Mật khẩu cần từ 15 ký tự, vì ai cũng mở được địa chỉ bản thử."
  read -rsp "Nhập lại: " again
  echo
  [[ $again == "$SEED_ACCOUNT_PASSWORD" ]] || stop "Hai lần nhập không giống nhau."
  export SEED_ACCOUNT_PASSWORD
  # shellcheck disable=SC2016
  dc run --rm -T -e SEED_ACCOUNT_PASSWORD ops sh -c '
    seed() { name=$1; shift; env "SEED_DATABASE_URL=$DATABASE_URL" npm run --silent "db:seed:$name" -- --apply "$@"; }
    seed products && seed accounts --remote'
}

# The master key makes the bucket and a weaker key, and is then forgotten. The weaker key
# can add, read and hide copies in this bucket. It cannot remove one for good.
connect_backblaze() {
  local id key session reply bucket name endpoint probe
  [[ -z ${RCLONE_CONFIG_STORE_ACCESS_KEY_ID:-} ]] ||
    stop "Máy này đã nối kho sao lưu. Muốn nối kho khác, xóa giá trị RCLONE_CONFIG_STORE_ACCESS_KEY_ID trong backup.env trước."
  echo "Mở trang Application Keys của Backblaze, bấm Generate New Master Application Key."
  read -rp "keyID: " id
  read -rsp "applicationKey (không hiện chữ): " key
  echo
  [[ $id =~ ^[A-Za-z0-9]+$ && $key =~ ^[A-Za-z0-9+/_=-]+$ ]] || stop "Khóa không đúng dạng."
  # Secrets reach curl through its standard input, so other programs cannot see them.
  session=$(printf 'user = "%s:%s"\n' "$id" "$key" |
    curl -fsS -m 30 -K - "${B2_API:-https://api.backblazeb2.com}/b2api/v4/b2_authorize_account") ||
    stop "Backblaze không nhận khóa này."
  unset key
  endpoint=$(jq -er .apiInfo.storageApi.s3ApiUrl <<<"$session")
  b2() {
    jq -r '"header = \"Authorization: \(.authorizationToken)\""' <<<"$session" |
      curl -fsS -m 30 -K - --json "$2" "$(jq -er .apiInfo.storageApi.apiUrl <<<"$session")/b2api/v4/$1"
  }

  name="elmee-$(openssl rand -hex 8)"
  bucket=$(b2 b2_create_bucket "$(jq --arg n "$name" '{
    accountId, bucketName: $n, bucketType: "allPrivate",
    lifecycleRules: [{fileNamePrefix: "", daysFromHidingToDeleting: 7, daysFromUploadingToHiding: null}]}' <<<"$session")" |
    jq -er .bucketId) || stop "Không tạo được kho trên Backblaze. Dùng khóa Master, không dùng khóa thường."
  reply=$(b2 b2_create_key "$(jq --arg n "$name" --arg b "$bucket" '{
    accountId, keyName: $n, bucketIds: [$b],
    capabilities: ["listBuckets", "listFiles", "readFiles", "writeFiles"]}' <<<"$session")") ||
    stop "Đã tạo kho $name nhưng không tạo được khóa cho máy chủ. Xóa kho đó trên Backblaze rồi chạy lại."

  save_setting RCLONE_CONFIG_STORE_TYPE s3
  save_setting RCLONE_CONFIG_STORE_PROVIDER Other
  save_setting RCLONE_CONFIG_STORE_NO_CHECK_BUCKET true
  save_setting RCLONE_CONFIG_STORE_ENDPOINT "$endpoint"
  # https://s3.REGION.backblazeb2.com
  save_setting RCLONE_CONFIG_STORE_REGION "$(sed -E 's#^https?://s3\.([^.]+)\..*#\1#; t; s/.*/us-east-1/' <<<"$endpoint")"
  save_setting RCLONE_CONFIG_STORE_ACCESS_KEY_ID "$(jq -er .applicationKeyId <<<"$reply")"
  save_setting RCLONE_CONFIG_STORE_SECRET_ACCESS_KEY "$(jq -er .applicationKey <<<"$reply")"
  save_setting BACKUP_PATH "store:$name"
  load backup.env

  probe="thu-$(date +%s).txt"
  # The same three things as a backup: write, read back, hide.
  if ! echo "$probe" | store rcat "$BACKUP_PATH/$probe" ||
    [[ $(store cat "$BACKUP_PATH/$probe") != "$probe" ]] ||
    ! store deletefile "$BACKUP_PATH/$probe"; then
    save_setting RCLONE_CONFIG_STORE_ACCESS_KEY_ID ""
    stop "Ghi thử vào kho $name không đạt. Gửi dòng lỗi phía trên cho Claude. Chạy lại lệnh này sẽ tạo kho mới."
  fi
  say "Đã nối kho $name. Khóa Master không được lưu trên máy này"
  say "Việc cần làm: tạo lại khóa Master một lần nữa trên Backblaze để khóa vừa nhập hết hiệu lực"
  say "Việc cần làm: chép $ELMEE_HOME/backup.env về hai nơi ngoài máy chủ"
}

lock_ssh() {
  local file=/etc/ssh/sshd_config.d/00-elmee.conf
  [[ $EUID == 0 ]] || stop "Chạy lệnh này bằng tài khoản root."
  [[ -s /root/.ssh/authorized_keys ]] || stop "Chưa có khóa SSH nào trong /root/.ssh/authorized_keys. Chưa đổi gì."
  # Proof that the key works, before the other way in is closed.
  # Not grep -q: it would stop reading early, and journalctl would then report an error.
  journalctl -q -t sshd --since "-1 day" | grep "Accepted publickey for root " >/dev/null ||
    stop "Chưa thấy ai vào máy này bằng khóa trong 24 giờ qua. Mở cửa sổ thứ hai, vào thử bằng khóa, rồi chạy lại. Chưa đổi gì."
  # The first value sshd reads wins, hence 00-.
  printf '%s\n' "PasswordAuthentication no" "KbdInteractiveAuthentication no" "PermitRootLogin prohibit-password" >"$file"
  install -d -m 755 /run/sshd
  if ! sshd -t || ! sshd -T | grep -x "passwordauthentication no" >/dev/null; then
    rm -f "$file"
    stop "Cấu hình SSH không hợp lệ nên đã bỏ thay đổi."
  fi
  systemctl try-reload-or-restart ssh
  say "Đã tắt đăng nhập bằng mật khẩu. Giữ cửa sổ này, mở cửa sổ khác vào thử bằng khóa"
}

status() {
  local last=chưa_có
  [[ ! -e $ELMEE_HOME/.last-backup ]] || last=$(date -r "$ELMEE_HOME/.last-backup" '+%d/%m %H:%M')
  echo "Bản đang chạy:   $(current)"
  echo "Bản trước:       $(previous)"
  echo "Sao lưu gần nhất: ${last/_/ }"
  echo "RAM đang dùng:   $(memory_used)%"
  echo "Ổ đĩa đang dùng: $(disk_used)%"
  [[ -z $(current) ]] || dc ps --format 'table {{.Service}}\t{{.Status}}'
}

command=${1:-}
shift || true
case $command in
deploy | rollback | restart | backup | watch | maintenance | rebuild | unblock | status | _backup) ;;
admin | password | test-email | test-alert | sample-data | connect-backblaze | lock-ssh) ;;
*)
  sed -n '2,/^set /{/^set /d;s/^# \{0,1\}//p}' "$self"
  exit 2
  ;;
esac
if [[ $command == lock-ssh ]]; then
  lock_ssh
  exit
fi
load backup.env
case $command in
_backup | status | admin | password | test-email | test-alert) ;;
*)
  exec 9>"$ELMEE_HOME/.lock"
  # watch must not restart parts that a deploy is replacing.
  if [[ $command == watch ]]; then flock -n 9 || exit 0; else
    flock -w 600 9 || fail "Lệnh $command chưa chạy vì một việc khác chạy quá 10 phút. Việc cần làm: nhờ Claude xem máy chủ."
  fi
  ;;
esac
case $command in
rollback | restart | admin | password | test-email | sample-data | unblock) need_release ;;
# On a schedule: a machine that is set up but still empty is not an error.
_backup | backup | maintenance) [[ -n $(current) ]] || { say "Chưa có shop trên máy này, bỏ qua"; exit 0; } ;;
esac
case $command in
deploy) deploy "${1:?Thiếu số bản, ví dụ r128}" ;;
rollback) rollback ;;
restart)
  check_settings
  dc up -d --wait --wait-timeout 90 db web || fail "Web không chạy với cấu hình mới. Việc cần làm: sửa lại server.env rồi chạy elmee restart."
  dc up -d caddy
  say "Đã áp dụng cấu hình"
  ;;
backup) bash "$self" _backup || fail "Sao lưu lỗi. Web vẫn chạy, bản sao lưu cũ vẫn còn. Việc cần làm: nhờ Claude chạy elmee backup để xem lỗi." ;;
_backup) backup ;;
watch) watch ;;
maintenance) dc run --rm -T ops npm run --silent db:maintenance || fail "Dọn dữ liệu hết hạn bị lỗi. Web vẫn chạy bình thường. Việc cần làm: báo Claude khi tiện." ;;
rebuild) rebuild "${1:?Thiếu file khóa giải mã}" "${2:-}" ;;
unblock) dc run --rm -T ops npx prisma migrate resolve --rolled-back "${1:?Thiếu tên migration}" ;;
admin)
  email=${1:?Thiếu email}
  name=${2:?Thiếu tên}
  shift 2
  dc run --rm ops npm run --silent staff:provision -- --email "$email" --name "$name" --role admin "$@"
  ;;
password) dc run --rm tools npm run --silent staff:password-reset -- --email "${1:?Thiếu email}" ;;
test-email) dc run --rm -T --no-deps tools npm run --silent email:test -- "${1:?Thiếu email}" ;;
test-alert)
  [[ -n ${ALERT_URL:-} ]] || stop "ALERT_URL trong backup.env đang trống."
  send "Đây là tin thử. Điện thoại của bạn đã nhận được cảnh báo từ máy chủ." || stop "Không gửi được. Kiểm tra ALERT_URL."
  say "Đã gửi. Điện thoại chưa có tin thì xem lại tên kênh trong ứng dụng ntfy"
  ;;
sample-data) sample_data ;;
connect-backblaze) connect_backblaze ;;
status) status ;;
esac

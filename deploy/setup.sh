#!/usr/bin/env bash
# Cài một máy Ubuntu 24.04 trống để chạy shop. Chạy bằng root, chạy lại bao nhiêu lần cũng được:
#   curl -fsSL https://raw.githubusercontent.com/ngkhoa1610/rental/main/deploy/setup.sh | bash
# Password login stays on here. `elmee lock-ssh` turns it off once a key has worked.
set -euo pipefail

umask 022
home=/opt/elmee
source_ref=${ELMEE_REF:-main}

step() { printf '\n== %s\n' "$*"; }
stop() {
  printf 'DỪNG: %s\n' "$*" >&2
  exit 1
}
# Writes standard input to a file. True when the content changed.
put() {
  local next
  next=$(mktemp)
  cat >"$next"
  if cmp -s "$next" "$1"; then
    rm -f "$next"
    return 1
  fi
  install -D -m 644 "$next" "$1"
  rm -f "$next"
}
quiet_apt() { DEBIAN_FRONTEND=noninteractive NEEDRESTART_MODE=a apt-get -qq -y -o DPkg::Lock::Timeout=600 -o Dpkg::Options::=--force-confold "$@" >/dev/null; }

check_machine() {
  [[ $EUID == 0 ]] || stop "Chạy bằng tài khoản root."
  # shellcheck source=/dev/null
  . /etc/os-release
  [[ ${ID:-} == ubuntu && ${VERSION_ID:-} == 24.04 ]] || stop "Script này viết cho Ubuntu 24.04. Máy này là ${PRETTY_NAME:-không rõ}."
  (($(awk '/^MemTotal/{print int($2/1024)}' /proc/meminfo) >= 1700)) || stop "Máy cần khoảng 2 GB RAM."
}

# A new machine is often busy with its own first update. apt waits by itself for one of
# its two locks only.
refresh_lists() {
  local tries=60 answer
  until answer=$(quiet_apt update 2>&1); do
    if [[ $answer != *"lists/lock"* ]] || ((tries-- <= 0)); then
      stop "Không tải được danh sách gói: $answer"
    fi
    ((tries % 6)) || echo "Ubuntu đang tự cập nhật, chờ thêm một chút"
    sleep 10
  done
}

install_packages() {
  step "Cập nhật Ubuntu và cài công cụ"
  refresh_lists
  quiet_apt upgrade
  quiet_apt install age ca-certificates curl jq openssl ufw unattended-upgrades
  install -m 0755 -d /etc/apt/keyrings
  [[ -s /etc/apt/keyrings/docker.asc ]] ||
    curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
  chmod a+r /etc/apt/keyrings/docker.asc
  echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu noble stable" |
    put /etc/apt/sources.list.d/docker.list || true
  refresh_lists
  quiet_apt install docker-ce docker-ce-cli containerd.io docker-compose-plugin
}

configure_docker() {
  step "Docker"
  local settings=/etc/docker/daemon.json before='{}'
  [[ ! -s $settings ]] || before=$(<"$settings")
  # live-restore: the shop keeps running while Docker itself is updated.
  if jq '. + {"live-restore": true, "log-driver": "json-file", "log-opts": {"max-size": "10m", "max-file": "5"}}' \
    <<<"$before" | put "$settings"; then
    systemctl restart docker
  fi
  systemctl enable -q --now docker
}

add_swap() {
  step "Bộ nhớ dự phòng 2 GB"
  if [[ -z $(swapon --show --noheadings) ]]; then
    [[ -e /swapfile ]] || fallocate -l 2G /swapfile
    chmod 600 /swapfile
    mkswap /swapfile >/dev/null
    swapon /swapfile
  fi
  if swapon --show=NAME --noheadings | grep -qx /swapfile && ! grep -q '^/swapfile ' /etc/fstab; then
    echo "/swapfile none swap sw 0 0" >>/etc/fstab
  fi
  ! echo "vm.swappiness = 10" | put /etc/sysctl.d/90-elmee.conf || sysctl -q -p /etc/sysctl.d/90-elmee.conf
}

configure_firewall() {
  step "Tường lửa: chỉ mở SSH, 80 và 443"
  local port ports
  # sshd -T needs this directory, which is missing before the first SSH login.
  install -d -m 755 /run/sshd
  # The port of this very connection stays open too, whatever sshd is set to.
  ports=$(sshd -T | awk '/^port /{print $2}'; awk '{print $4}' <<<"${SSH_CONNECTION:-}") || true
  [[ $ports =~ [0-9] ]] || stop "Không đọc được cổng SSH nên chưa bật tường lửa, để bạn không bị khóa ở ngoài."
  for port in $ports; do
    ufw allow "$port/tcp" >/dev/null
  done
  ufw allow 80/tcp >/dev/null
  ufw allow 443/tcp >/dev/null
  ufw default deny incoming >/dev/null
  ufw --force enable >/dev/null
}

configure_updates() {
  step "Tự vá lỗi bảo mật, khởi động lại lúc 4:30 sáng khi cần"
  timedatectl set-timezone Asia/Ho_Chi_Minh
  put /etc/apt/apt.conf.d/20auto-upgrades <<'CONF' || true
APT::Periodic::Update-Package-Lists "1";
APT::Periodic::Unattended-Upgrade "1";
CONF
  put /etc/apt/apt.conf.d/52elmee <<'CONF' || true
Unattended-Upgrade::Origins-Pattern { "origin=Docker,label=Docker CE"; };
Unattended-Upgrade::Automatic-Reboot "true";
Unattended-Upgrade::Automatic-Reboot-WithUsers "true";
Unattended-Upgrade::Automatic-Reboot-Time "04:30";
Unattended-Upgrade::Remove-Unused-Dependencies "true";
CONF
  put /etc/systemd/system/apt-daily.timer.d/elmee.conf <<'CONF' || true
[Timer]
OnCalendar=
OnCalendar=02:45
RandomizedDelaySec=5m
CONF
  put /etc/systemd/system/apt-daily-upgrade.timer.d/elmee.conf <<'CONF' || true
[Timer]
OnCalendar=
OnCalendar=03:20
RandomizedDelaySec=5m
CONF
  ! printf '[Journal]\nSystemMaxUse=200M\n' | put /etc/systemd/journald.conf.d/elmee.conf ||
    systemctl restart systemd-journald
}

install_kit() {
  step "Bộ lệnh elmee"
  local from="" next
  mkdir -p "$home"
  chmod 700 "$home"
  next=$(mktemp -d "$home/.kit.XXXXXX")
  # Run from a copy of the repository, or downloaded alone.
  [[ -z ${BASH_SOURCE[0]:-} ]] || from=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
  if [[ -n $from && -f $from/compose.yaml && -f $from/elmee.sh ]]; then
    cp "$from"/{setup.sh,elmee.sh,compose.yaml,Caddyfile,server.env.example,backup.env.example} "$next/"
  else
    curl -fsSL "https://codeload.github.com/ngkhoa1610/rental/tar.gz/$source_ref" |
      tar -xz -C "$next" --strip-components=2 --wildcards '*/deploy/*'
  fi
  [[ -f $next/elmee.sh && -f $next/compose.yaml ]] || stop "Không tải được bộ cài."
  chmod 755 "$next" "$next/elmee.sh"
  rm -rf "$home/kit.old"
  [[ ! -d $home/kit ]] || mv "$home/kit" "$home/kit.old"
  mv "$next" "$home/kit"
  rm -rf "$home/kit.old"
  ln -sfn "$home/kit/elmee.sh" /usr/local/bin/elmee
}

# Never touches a file that is already there.
create_settings() {
  step "File cấu hình"
  umask 077
  if [[ ! -e $home/server.env ]]; then
    sed -e "s/^POSTGRES_PASSWORD=$/&$(openssl rand -hex 24)/" -e "s/^AUTH_SECRET=$/&$(openssl rand -hex 32)/" \
      "$home/kit/server.env.example" >"$home/server.env"
  fi
  if [[ ! -e $home/backup.env ]]; then
    sed "s#^ALERT_URL=\$#&https://ntfy.sh/elmee-$(openssl rand -hex 12)#" "$home/kit/backup.env.example" >"$home/backup.env"
  fi
  umask 022
}

schedule() {
  step "Lịch chạy: kiểm tra mỗi phút, sao lưu mỗi 6 giờ, dọn dữ liệu mỗi ngày"
  local name when
  while read -r name when; do
    put "/etc/systemd/system/elmee-$name.service" <<CONF || true
[Unit]
Description=Elmee: $name
Requires=docker.service
After=docker.service network-online.target
Wants=network-online.target

[Service]
Type=oneshot
ExecStart=/usr/local/bin/elmee $name
CONF
    put "/etc/systemd/system/elmee-$name.timer" <<CONF || true
[Unit]
Description=Elmee: $name

[Timer]
OnCalendar=$when
AccuracySec=1s
Persistent=$([[ $name == watch ]] && echo false || echo true)

[Install]
WantedBy=timers.target
CONF
  done <<'PLAN'
watch *-*-* *:*:00
backup *-*-* 03,09,15,21:00:00
maintenance *-*-* 03:40:00
PLAN
  # Without this, the check of every minute fills the system log. Its alerts are in alerts.log.
  printf '[Service]\nLogLevelMax=notice\n' | put /etc/systemd/system/elmee-watch.service.d/quiet.conf || true
  systemctl daemon-reload
  systemctl enable -q --now elmee-watch.timer elmee-backup.timer elmee-maintenance.timer
  systemctl restart apt-daily.timer apt-daily-upgrade.timer
}

report() {
  local alert_url
  alert_url=$(sed -n "s/^ALERT_URL=//p" "$home/backup.env" | tr -d "'")
  cat <<TEXT

XONG. Máy đã sẵn sàng.

Kênh cảnh báo (coi như mật khẩu, đừng đăng công khai):
  $alert_url
Trong ứng dụng ntfy, bấm dấu cộng và nhập phần sau ntfy.sh/. Rồi chạy: elmee test-alert

Việc tiếp theo:
  1. Mở cửa sổ thứ hai, vào máy bằng khóa SSH, rồi chạy: elmee lock-ssh
  2. Điền cấu hình: nano $home/server.env
  3. Điền AGE_RECIPIENT: nano $home/backup.env
  4. Nối kho sao lưu: elmee connect-backblaze
  5. Đưa web lên: elmee deploy BẢN
TEXT
  [[ ! -e /var/run/reboot-required ]] || echo "Ubuntu cần khởi động lại một lần: gõ reboot, chờ 1 phút rồi vào lại."
}

# Everything is in functions, so a download that breaks halfway runs nothing.
main() {
  check_machine
  install_packages
  configure_docker
  add_swap
  configure_firewall
  configure_updates
  install_kit
  create_settings
  schedule
  report
}
main "$@"

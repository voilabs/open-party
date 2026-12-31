#!/bin/sh
# Open Party: installs and looks after your own server, or one part of it.
#
#   curl -fsSL https://openparty.me/install.sh | sh
#
# It asks what this machine should do. Everything it asks can also be given as an option: sh install.sh --help
# After installing, the same file stays in the install folder as `openparty` (status, logs, update, backup, ...).
set -eu

REPO=${OPENPARTY_REPO:-voilabs/open-party}
REF=${OPENPARTY_REF:-main}
SOURCE=${OPENPARTY_SOURCE:-}      # a folder with the source; empty: download it
DIR=${OPENPARTY_DIR:-}
MODE='' PARTS='' DOMAIN='' EMAIL='' JOIN='' BIND='' TURN_HOST='' PUBLIC_IP='' NAME='' DB='' HTTPS='' BUILD='' YES='' LANGUAGE='' START=1 REMOTE=1 INSECURE='' TMP=''

# ---------- words ----------
case "${LC_ALL:-${LC_MESSAGES:-${LANG:-}}}" in tr*) LANGUAGE='tr';; *) LANGUAGE='en';; esac
t() { if [ "$LANGUAGE" = tr ]; then printf '%s' "$2"; else printf '%s' "$1"; fi; }
if [ -t 1 ] && [ -z "${NO_COLOR:-}" ]; then B=$(printf '\033[1m') D=$(printf '\033[2m') C=$(printf '\033[38;5;74m') G=$(printf '\033[32m') Y=$(printf '\033[33m') R=$(printf '\033[31m') N=$(printf '\033[0m')
else B='' D='' C='' G='' Y='' R='' N=''; fi
say() { printf '%s\n' "$*"; }
ok() { printf '%s\n' "$G✓$N $*"; }
warn() { printf '%s\n' "$Y!$N $*" >&2; }
die() { printf '%s\n' "$R✗$N $*" >&2; exit 1; }
trap '[ -z "$TMP" ] || rm -rf "$TMP"' EXIT
trap 'exit 130' INT TERM

help() {
  if [ "$LANGUAGE" = tr ]; then cat <<'E'
Open Party kurulumu

Kurmak:   sh install.sh [seçenekler]      seçenek vermezsen sorarak ilerler
Yönetmek: openparty KOMUT                 kurulum klasöründeki dosya

Kurulum türleri (--mode):
  local    bu bilgisayarda dene, internete açılmaz
  full     her şey bu sunucuda
  api      API ve veritabanı; arayüz ve yayın başka yerde
  web      yalnızca arayüz (uygulama ve tanıtım sitesi)
  node     yalnızca yayın sunucusu (tarayıcılar ve görüntü)
  turn     yalnızca TURN (görüntü ve sesin geçtiği aktarıcı)

Seçenekler:
  --parts api,web,site,node,turn   parçaları kendin seç
  --domain ornek.com      app.ornek.com ve api.ornek.com da kullanılır
  --admin e@posta         bu hesap kayıt olunca yönetici olur
  --db LİNK               kendi PostgreSQL veritabanın (vermezsen burada kurulur)
  --https / --no-https    sertifikaları burada al / önünde kendi proxy'n var
  --port N                proxy'nin bağlanacağı yerel port (varsayılan 8080)
  --turn-host ADRES       TURN sunucusunun adresi
  --public-ip IP          bu makinenin dış IP'si (turn)
  --bind IP               yayın portlarının açılacağı özel ağ adresi (node)
  --join KOD              ana sunucuda `openparty code` komutunun verdiği kod
  --build                 hazır imaj indirme, kaynaktan derle
  --dir KLASÖR            kurulum yeri (varsayılan /opt/openparty)
  --no-start              dosyaları hazırla ama başlatma
  --no-remote             yönetim paneli bu makineyi güncelleyemesin
  --lang tr|en            dil
  --yes                   soru sorma

Komutlar:
  status  logs [servis]  start  stop  restart  update  backup
  code [turn]                başka makineye kurulum kodu (turn: yalnızca TURN için)
  add-node AD ADRES          yayın sunucusu ekle
  remote on|off              yönetim panelinden güncellemeyi aç, kapat
  connect KOD                TURN makinesi: yeni şifreyi panelden kendisi alsın
  uninstall [--data]         kaldır; --data verileri de siler
E
  else cat <<'E'
Open Party installer

Install:  sh install.sh [options]         without options it asks as it goes
Manage:   openparty COMMAND               the file in the install folder

What to install (--mode):
  local    try it on this computer, closed to the internet
  full     everything on this server
  api      the API and database; the interface and the stream live elsewhere
  web      only the interface (the app and the public site)
  node     only a streaming server (the browsers and the picture)
  turn     only TURN (the relay for picture and voice)

Options:
  --parts api,web,site,node,turn   choose the parts yourself
  --domain example.com    app.example.com and api.example.com are used too
  --admin you@mail        this account becomes an admin when it signs up
  --db LINK               your own PostgreSQL database (without it, one is set up here)
  --https / --no-https    get certificates here / you have your own proxy in front
  --port N                local port for your proxy (default 8080)
  --turn-host ADDRESS     address of the TURN server
  --public-ip IP          this machine's public IP (turn)
  --bind IP               private network address for the streaming ports (node)
  --join CODE             the code `openparty code` prints on the main server
  --build                 build from source instead of downloading images
  --dir FOLDER            where to install (default /opt/openparty)
  --no-start              prepare the files but do not start
  --no-remote             the admin panel may not update this machine
  --lang tr|en            language
  --yes                   do not ask anything

Commands:
  status  logs [service]  start  stop  restart  update  backup
  code [turn]                a code for another machine (turn: for a TURN server only)
  add-node NAME ADDRESS      add a streaming server
  remote on|off              allow updates from the admin panel, or not
  connect CODE               TURN machine: take new secrets from the panel by itself
  uninstall [--data]         remove it; --data deletes the data too
E
  fi
}

# ---------- asking ----------
can_ask() { [ -z "$YES" ] && (: </dev/tty) 2>/dev/null; }
# ask VARIABLE "question" "default" : keeps a value that is already set
ask() {
  eval "_v=\$$1"; [ -z "$_v" ] || return 0
  if can_ask; then
    if [ -n "$3" ]; then printf '%s ' "$C?$N $2 ${D}[$3]$N" >/dev/tty; else printf '%s ' "$C?$N $2" >/dev/tty; fi
    IFS= read -r _v </dev/tty || die "$(t 'Stopped.' 'Durduruldu.')"
  fi
  [ -n "$_v" ] || _v=$3
  eval "$1=\$_v"
}
yes_no() {  # yes_no "question" y|n ; without a terminal the default counts
  _d=$2; if can_ask; then
    if [ "$_d" = y ]; then _h=$(t 'Y/n' 'E/h'); else _h=$(t 'y/N' 'e/H'); fi
    printf '%s ' "$C?$N $1 ${D}[$_h]$N" >/dev/tty; IFS= read -r _a </dev/tty || return 1; [ -z "$_a" ] || _d=$_a
  fi
  case "$_d" in y*|Y*|e*|E*) return 0;; *) return 1;; esac
}

# ---------- small tools ----------
has() { case " $PARTS " in *" $1 "*) return 0;; *) return 1;; esac; }
random() { od -An -N32 -tx1 /dev/urandom | tr -d ' \n'; }
min() { if [ "$1" -lt "$2" ]; then echo "$1"; else echo "$2"; fi; }
get() { [ -f "$DIR/.env" ] && sed -n "s/^$1=//p" "$DIR/.env" | tail -1 | sed 's/^"\(.*\)"$/\1/' || true; }
# put KEY VALUE : replaces the line or adds it; everything else in .env stays as the owner left it
put() {
  _k=$1 _val=$2; awk -v k="$_k" 'index($0, k "=") != 1' "$DIR/.env" > "$DIR/.env.new"
  printf '%s=%s\n' "$_k" "$_val" >> "$DIR/.env.new"; chmod 600 "$DIR/.env.new"; mv "$DIR/.env.new" "$DIR/.env"
}
keep() { [ -n "$(get "$1")" ] || put "$1" "$2"; }
private_ip() { case "$1" in 127.*|10.*|192.168.*|172.1[6-9].*|172.2[0-9].*|172.3[01].*|100.6[4-9].*|100.[7-9][0-9].*|100.1[01][0-9].*|100.12[0-7].*) return 0;; *) return 1;; esac; }
is_ip() { printf '%s' "$1" | grep -Eq '^[0-9]{1,3}(\.[0-9]{1,3}){3}$'; }
is_host() { printf '%s' "$1" | grep -Eq '^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$'; }
all_ips() { { ip -4 -o addr show 2>/dev/null | awk '{print $4}' | cut -d/ -f1; hostname -I 2>/dev/null | tr ' ' '\n'; } | grep -E '^[0-9.]+$' | sort -u; }
# A VPN address first, then a LAN one. Docker's own bridges are left out.
guess_private() {
  _p=$({ ip -4 -o addr show 2>/dev/null || true; } | awk '$2 !~ /^(lo|docker|br-|veth)/ {split($4, a, "/"); print ($2 ~ /^(wg|tailscale)/ ? 0 : 1), a[1]}' | sort -n | awk '{print $2}')
  for _i in $_p; do if private_ip "$_i"; then echo "$_i"; return; fi; done
}
# free PORT [udp] : stops before anything is written when another program already has the port
free() {
  if docker ps --format '{{.Ports}}' | grep -q ":$1->" || { ss -Hltn 2>/dev/null || netstat -ltn 2>/dev/null; } | awk '{print $4}' | grep -q "[:.]$1\$"; then
    die "$(t "Port $1 is already in use on this machine.${2:-}" "$1 portu bu makinede zaten kullanılıyor.${2:-}")"; fi
}
guess_public() { for _i in $(all_ips); do private_ip "$_i" || { echo "$_i"; return; }; done; }

dc() {
  if own_db; then set -- -f "$DIR/deploy/own-db.yml" "$@"; fi
  if [ "$(get OP_BUILD)" = 1 ]; then set -- -f "$DIR/deploy/build.yml" "$@"; fi
  COMPOSE_PROFILES=$(get COMPOSE_PROFILES) docker compose --project-directory "$DIR" --env-file "$DIR/.env" -f "$DIR/deploy/compose.yml" "$@"
}
own_db() { [ -n "$(get DATABASE_URL)" ]; }

# ---------- before installing ----------
need_docker() {
  if ! command -v docker >/dev/null 2>&1; then
    warn "$(t 'Docker is not installed.' 'Docker kurulu değil.')"
    [ "$(uname -s)" = Linux ] || die "$(t 'Install Docker Desktop, start it, and run this again: https://docs.docker.com/get-docker/' "Docker Desktop'ı kurup aç, sonra bunu tekrar çalıştır: https://docs.docker.com/get-docker/")"
    can_ask && yes_no "$(t "Install it now with Docker's own script (get.docker.com)?" "Docker'ın kendi betiğiyle (get.docker.com) şimdi kurulsun mu?")" y || die "$(t 'Install Docker first: https://docs.docker.com/engine/install/' "Önce Docker'ı kur: https://docs.docker.com/engine/install/")"
    [ "$(id -u)" = 0 ] || die "$(t 'Installing Docker needs root. Run this again with sudo.' 'Docker kurmak için root gerekir. Bunu sudo ile tekrar çalıştır.')"
    work; dl https://get.docker.com "$TMP/docker.sh"; sh "$TMP/docker.sh"
  fi
  docker info >/dev/null 2>&1 || die "$(t 'Docker is not running, or this user may not use it. Start it, or run this with sudo.' 'Docker çalışmıyor ya da bu kullanıcının izni yok. Docker'"'"'ı başlat veya bunu sudo ile çalıştır.')"
  _c=$(docker compose version --short 2>/dev/null | sed 's/^v//') || true
  [ -n "$_c" ] || die "$(t 'Docker Compose is missing: https://docs.docker.com/compose/install/' 'Docker Compose eksik: https://docs.docker.com/compose/install/')"
  _maj=${_c%%.*}; _rest=${_c#*.}; _mn=${_rest%%.*}
  if [ "$_maj" -lt 2 ] || { [ "$_maj" = 2 ] && [ "$_mn" -lt 24 ]; }; then die "$(t "Docker Compose $_c is too old, 2.24 or newer is needed." "Docker Compose $_c çok eski, en az 2.24 gerekir.")"; fi
}
dl() { if command -v curl >/dev/null 2>&1; then curl -fsSL "$1" -o "$2"; else wget -qO "$2" "$1"; fi; }
work() { [ -n "$TMP" ] || TMP=$(mktemp -d); }

fetch() {  # the source ends up in $SRC
  _here=$(cd "$(dirname "$0")" 2>/dev/null && pwd || true)
  if [ -n "$SOURCE" ]; then SRC=$SOURCE
  elif [ -z "${1:-}" ] && [ -f "$_here/deploy/compose.yml" ] && [ -f "$_here/install.sh" ]; then SRC=$_here
  else
    work; say "$(t 'Downloading the files...' 'Dosyalar indiriliyor...')"
    dl "https://codeload.github.com/$REPO/tar.gz/$REF" "$TMP/src.tgz" || die "$(t "Could not download $REPO ($REF)." "$REPO ($REF) indirilemedi.")"
    # Which version this is: GitHub writes the commit at the head of the file, and gives the files its time.
    GOT=$(gzip -dc "$TMP/src.tgz" 2>/dev/null | head -c 2048 | tr -c 'a-z0-9=' '\n' | sed -n 's/^comment=\([0-9a-f]\{40\}\)$/\1/p' | head -n 1) || GOT=''
    mkdir -p "$TMP/src"; tar xzf "$TMP/src.tgz" -C "$TMP/src" --strip-components=1; SRC=$TMP/src
  fi
  [ -f "$SRC/deploy/compose.yml" ] || die "$(t "No Open Party source in $SRC" "$SRC içinde Open Party kaynağı yok")"
}
place() {  # copies what this install needs from $SRC to $DIR; .env is never touched here
  set -- deploy infra apps/worker/seccomp.json apps/streamer/exit.ts install.sh .env.example
  [ "$BUILD" != 1 ] || set -- deploy infra apps/web apps/site apps/server apps/worker apps/streamer apps/warp install.sh .env.example
  tar cf - -C "$SRC" --exclude=node_modules --exclude=.next --exclude=dist --exclude=.astro --exclude='.env' "$@" | tar xf - -C "$DIR"
  ops_dirs; if [ -n "${GOT:-}" ]; then echo "$GOT|$(date -u -r "$SRC/install.sh" +%Y-%m-%dT%H:%M:%SZ 2>/dev/null || true)" > "$DIR/ops/version"; else rm -f "$DIR/ops/version"; fi
  mv "$DIR/install.sh" "$DIR/openparty"; chmod +x "$DIR/openparty"; chmod go-w "$DIR/openparty"; chmod -R a+rX,go-w "$DIR/deploy" "$DIR/infra" "$DIR/apps"
}

# ---------- the questions ----------
pick() {
  [ -n "$MODE$PARTS" ] && return 0
  can_ask || die "$(t 'Say what to install, for example --mode full. See --help.' 'Ne kurulacağını söyle, örneğin --mode full. Bkz. --help.')"
  { say; say "$B$(t 'What should this machine do?' 'Bu makine ne yapsın?')$N"; say
    say "  ${C}1$N  $(t 'Try it here            on this computer, closed to the internet' 'Burada dene             bu bilgisayarda, internete kapalı')"
    say "  ${C}2$N  $(t 'Everything             the whole package on one server' 'Tam paket               her şey tek sunucuda')"
    say "  ${C}3$N  $(t 'Streaming server only  browsers and picture, for an existing server' 'Yalnız yayın sunucusu   tarayıcılar ve görüntü, var olan bir sunucu için')"
    say "  ${C}4$N  $(t 'API only               the interface and stream live elsewhere' 'Yalnız API              arayüz ve yayın başka yerde')"
    say "  ${C}5$N  $(t 'Interface only         the app and the public site' 'Yalnız arayüz           uygulama ve tanıtım sitesi')"
    say "  ${C}6$N  $(t 'TURN only              the relay for picture and voice' 'Yalnız TURN             görüntü ve ses aktarıcısı')"
    say "  ${C}7$N  $(t 'Choose the parts       mix them yourself' 'Parçaları seç           kendin karıştır')"; say; } >/dev/tty
  _n=''; ask _n "$(t 'Number:' 'Numara:')" 1
  case "$_n" in 1) MODE=local;; 2) MODE=full;; 3) MODE=node;; 4) MODE=api;; 5) MODE=web;; 6) MODE=turn;; 7) MODE=custom;; *) die "$(t "There is no option $_n." "$_n diye bir seçenek yok.")";; esac
}
parts() {
  case "$MODE" in
    '') PARTS=$(printf '%s' "$PARTS" | tr ',' ' ');;
    local) PARTS='api web site node';;
    full) PARTS='api web site node'
      if [ -z "$TURN_HOST" ] && yes_no "$(t 'Run TURN here too? Easy, but it shows this server'"'"'s IP to visitors. No: you use another machine for it.' 'TURN da burada çalışsın mı? Kolaydır ama ziyaretçiler bu sunucunun IP'"'"'sini görür. Hayır: onu başka makineye kurarsın.')" y; then PARTS="$PARTS turn"; fi;;
    api) PARTS=api;; web) PARTS='web site';; node) PARTS=node;; turn) PARTS=turn;;
    custom)
      for _p in api web site node turn; do
        case $_p in api) _q=$(t 'API and database?' 'API ve veritabanı?');; web) _q=$(t 'The app people use?' 'Kullanıcıların uygulaması?');; site) _q=$(t 'The public site?' 'Tanıtım sitesi?');;
          node) _q=$(t 'Streaming server (browsers and picture)?' 'Yayın sunucusu (tarayıcılar ve görüntü)?');; turn) _q=$(t 'TURN relay?' 'TURN aktarıcısı?');; esac
        if yes_no "$_q" n; then PARTS="$PARTS $_p"; fi
      done; PARTS=${PARTS# };;
    *) die "$(t "Unknown --mode: $MODE" "Bilinmeyen --mode: $MODE")";;
  esac
  [ -n "$PARTS" ] || die "$(t 'Nothing was chosen.' 'Hiçbir şey seçilmedi.')"
  for _p in $PARTS; do case $_p in api|web|site|node|turn) ;; *) die "$(t "Unknown part: $_p" "Bilinmeyen parça: $_p")";; esac; done
}
read_code() {
  _raw=$(printf '%s' "$JOIN" | base64 -d 2>/dev/null) || _raw=''
  case "$_raw" in op1\|*) ;; *) die "$(t 'That code is not valid. Copy it again from `openparty code`.' 'Kod geçerli değil. `openparty code` çıktısından tekrar kopyala.')";; esac
  J_WORKER=$(printf '%s' "$_raw" | cut -d'|' -f2); J_TURN=$(printf '%s' "$_raw" | cut -d'|' -f3); J_URLS=$(printf '%s' "$_raw" | cut -d'|' -f4); J_DOMAIN=$(printf '%s' "$_raw" | cut -d'|' -f5)
  J_KEY=$(printf '%s' "$_raw" | cut -d'|' -f6 | tr -cd 'a-f0-9'); J_API=$(printf '%s' "$_raw" | cut -d'|' -f7); case "$J_API" in https://*) is_host "${J_API#https://}" || J_API='';; *) J_API='';; esac   # secrets only travel encrypted
  if has node && [ -z "$J_WORKER" ]; then die "$(t 'That code is for a TURN server only. For a streaming server run `openparty code`.' 'Bu kod yalnızca TURN sunucusu için. Yayın sunucusu için `openparty code` çalıştır.')"; fi
}

install() {
  say; say "  $B${C}Open Party$N"; need_docker
  if [ -z "$DIR" ]; then DIR=/opt/openparty; [ "$(uname -s)" = Linux ] || DIR=$HOME/openparty; fi
  case "$DIR" in /*) ;; *) DIR=$(pwd)/$DIR;; esac
  if [ -f "$DIR/.env" ]; then die "$(t "Already installed in $DIR. Use $DIR/openparty update, or choose another place with --dir." "$DIR içinde zaten kurulu. $DIR/openparty update kullan ya da --dir ile başka yer seç.")"; fi
  mkdir -p "$DIR" 2>/dev/null && [ -w "$DIR" ] || die "$(t "Cannot write to $DIR. Run this with sudo, or choose a folder with --dir." "$DIR klasörüne yazılamıyor. sudo ile çalıştır ya da --dir ile klasör seç.")"
  pick; parts
  J_WORKER='' J_TURN='' J_URLS='' J_DOMAIN='' J_KEY='' J_API='' OUTSIDE=''
  if ! has api && { has node || has turn; }; then
    ask JOIN "$(t 'Code from the main server (run `openparty code` there):' 'Ana sunucudaki kod (orada `openparty code` çalıştır):')" ''
    [ -n "$JOIN" ] || die "$(t 'The code is needed: install the API first, then run `openparty code` there.' 'Kod gerekli: önce API'"'"'yi kur, sonra orada `openparty code` çalıştır.')"
    read_code
  fi

  if [ "$MODE" != local ] && { has api || has web || has site; }; then
    ask DOMAIN "$(t 'Your domain (example.com; app. and api. go in front of it):' 'Alan adın (ornek.com; önüne app. ve api. gelir):')" "$J_DOMAIN"
    DOMAIN=$(printf '%s' "$DOMAIN" | tr 'A-Z' 'a-z' | sed 's#^https*://##; s#/.*##')
    is_host "$DOMAIN" && case "$DOMAIN" in *.*) true;; *) false;; esac || die "$(t "Not a domain: $DOMAIN" "Alan adı değil: $DOMAIN")"
    if [ -z "$HTTPS" ]; then if yes_no "$(t 'Get HTTPS certificates here (ports 80 and 443)? No: you already have a proxy in front.' 'HTTPS sertifikaları burada alınsın mı (80 ve 443 portları)? Hayır: önünde zaten bir proxy var.')" y; then HTTPS=1; else HTTPS=0; fi; fi
  fi
  if has api; then ask EMAIL "$(t 'Your e-mail, to become the admin when you sign up (optional):' 'Kayıt olunca yönetici olacak e-postan (isteğe bağlı):')" ''; fi
  if has api && [ "$MODE" != local ]; then
    if [ -z "$DB" ] && can_ask && ! yes_no "$(t 'Set up the database here too? No: you give the link of your own PostgreSQL.' 'Veritabanı da burada kurulsun mu? Hayır: kendi PostgreSQL linkini verirsin.')" y; then ask DB "$(t 'Link (postgres://user:password@host:5432/name):' 'Link (postgres://kullanıcı:şifre@adres:5432/ad):')" ''; fi
  fi
  if [ -n "$DB" ]; then
    has api || die "$(t '--db goes with the API.' '--db yalnızca API ile kullanılır.')"
    printf '%s' "$DB" | grep -Eq '^postgres(ql)?://[^[:space:]"]+@[^[:space:]"/]+/[^[:space:]"]+$' || die "$(t 'That is not a PostgreSQL link: postgres://user:password@host:5432/name' 'Bu bir PostgreSQL linki değil: postgres://kullanıcı:şifre@adres:5432/ad')"
    case "$DB" in *@localhost[:/]*|*@127.*) die "$(t 'localhost means the container itself there. Give an address other machines can reach.' 'localhost orada konteynerin kendisi demek. Başka makinelerin ulaşabildiği bir adres ver.')";; esac
    DB=$(printf '%s' "$DB" | sed "s/\\$/%24/g; s/'/%27/g")   # Compose would read a $ in .env as the start of a name
  fi
  if has turn; then
    ask PUBLIC_IP "$(t "This machine's public IP:" "Bu makinenin dış IP'si:")" "$(guess_public)"
    is_ip "$PUBLIC_IP" || die "$(t 'TURN needs this machine'"'"'s public IP (--public-ip).' 'TURN için bu makinenin dış IP'"'"'si gerekli (--public-ip).')"
    TURN_HOST=${TURN_HOST:-$PUBLIC_IP}
  elif has api && [ "$MODE" != local ]; then
    ask TURN_HOST "$(t 'Address of the TURN server (IP or name of the machine you will install it on):' 'TURN sunucusunun adresi (kuracağın makinenin IP'"'"'si ya da adı):')" ''
    [ -n "$TURN_HOST" ] && is_host "$TURN_HOST" || die "$(t 'Picture and voice need a TURN server: give --turn-host.' 'Görüntü ve ses için TURN sunucusu gerekir: --turn-host ver.')"
  fi
  if has node && ! has api; then
    ask BIND "$(t "This machine's address on the private network it shares with the API (WireGuard, Tailscale, LAN):" "Bu makinenin API ile ortak özel ağdaki adresi (WireGuard, Tailscale, LAN):")" "$(guess_private)"
    is_ip "$BIND" || die "$(t 'A private network address is needed (--bind).' 'Özel ağ adresi gerekli (--bind).')"
    private_ip "$BIND" || [ -n "$INSECURE" ] || die "$(t "$BIND is a public address. What people type travels unencrypted on these ports, so use a VPN address." "$BIND herkese açık bir adres. İnsanların yazdıkları bu portlardan şifresiz geçer, VPN adresi kullan.")"
  fi

  HTTP_PORT=${HTTP_PORT:-8080}
  if has api || has web || has site; then free "$HTTP_PORT" "$(t ' Choose another one with --port.' ' --port ile başka port seç.')"; fi
  if [ "$HTTPS" = 1 ]; then _m=$(t ' Use --no-https if it is your own proxy.' ' Kendi proxy'"'"'nse --no-https kullan.'); free 80 "$_m"; free 443 "$_m"; fi
  if [ "$MODE" = local ]; then free "${LOCAL_TURN_PORT:-3478}" "$(t ' Set LOCAL_TURN_PORT to choose another one.' ' LOCAL_TURN_PORT ile başka port ver.')"; elif has turn; then free 3478; fi
  if has node && ! has api; then free 9400; free 9500; fi

  # The published images are for x86-64.
  case "$(uname -m)" in x86_64|amd64) ;; *) if [ -z "$BUILD" ] && [ "$PARTS" != turn ]; then warn "$(t "No ready images for $(uname -m): building from source." "$(uname -m) için hazır imaj yok: kaynaktan derlenecek.")"; BUILD=1; fi;; esac

  _mem=$(awk '/MemTotal/ {print int($2 / 1048576 + 0.5)}' /proc/meminfo 2>/dev/null || echo 8); _mem=${_mem:-8}
  if has node && [ "$_mem" -lt 4 ]; then warn "$(t "This machine has $_mem GB of memory. Each room needs about 2.5 GB." "Bu makinede $_mem GB bellek var. Her oda yaklaşık 2,5 GB ister.")"; fi

  say; say "  $(t 'Parts' 'Parçalar'):  $B$PARTS$N"; [ -z "$DOMAIN" ] || say "  $(t 'Domain' 'Alan adı'): $B$DOMAIN$N"; say "  $(t 'Folder' 'Klasör'):   $B$DIR$N"; say
  yes_no "$(t 'Install?' 'Kurulsun mu?')" y || die "$(t 'Nothing was changed.' 'Hiçbir şey değişmedi.')"

  fetch; place
  ( umask 077; printf '%s\n' "# Written by install.sh. Every setting is explained in .env.example. After a change: ./openparty restart" > "$DIR/.env" )
  _prof=$(printf '%s' "$PARTS" | tr ' ' ',')
  case "$MODE" in local) _prof="$_prof,localturn";; esac
  if has node && ! has api; then _prof="$_prof,gate"; put NODE_BIND "$BIND"; fi
  [ "$HTTPS" != 1 ] || _prof="$_prof,https"
  put COMPOSE_PROFILES "$_prof"; put OP_VERSION "${OPENPARTY_VERSION:-latest}"; [ -z "${OPENPARTY_IMAGES:-}" ] || put OP_IMAGES "$OPENPARTY_IMAGES"; [ -z "${OPENPARTY_PROJECT:-}" ] || put OP_PROJECT "$OPENPARTY_PROJECT"
  if [ "$BUILD" = 1 ]; then put OP_BUILD 1; put OP_IMAGES openparty-local; fi
  put HTTP_BIND 127.0.0.1; put HTTP_PORT "$HTTP_PORT"

  if [ "$MODE" = local ]; then
    _h=openparty.localhost:$HTTP_PORT; _tp=${LOCAL_TURN_PORT:-3478}
    put PUBLIC_URL "http://app.$_h"; put API_URL "http://api.$_h"; put SITE_URL "http://$_h"; put COOKIE_DOMAIN openparty.localhost; put LOCAL_TURN_PORT "$_tp"
    put TURN_URLS "turn:localhost:$_tp?transport=udp,turn:localhost:$_tp?transport=tcp"; put STREAMER_TURN_URLS 'turn:coturn:3478?transport=udp,turn:coturn:3478?transport=tcp'
  elif [ -n "$DOMAIN" ]; then
    put PUBLIC_URL "https://app.$DOMAIN"; put API_URL "https://api.$DOMAIN"; put SITE_URL "https://$DOMAIN"; put COOKIE_DOMAIN "$DOMAIN"
    if ! has api; then put API_INTERNAL_URL "https://api.$DOMAIN"; fi
    _hosts=''; if has site; then _hosts="$_hosts, $DOMAIN"; fi; if has web; then _hosts="$_hosts, app.$DOMAIN"; fi; if has api; then _hosts="$_hosts, api.$DOMAIN"; fi
    put OP_HOSTS "${_hosts#, }"
  fi
  if has api; then
    if [ -n "$DB" ]; then put DATABASE_URL "$DB"; else put POSTGRES_USER openparty; put POSTGRES_DB openparty; put POSTGRES_PASSWORD "$(random)"; fi
    put BETTER_AUTH_SECRET "$(random)"; put DATA_KEY "$(random)"; put ADMIN_EMAILS "$EMAIL"
    put WORKER_SECRET "$(random)"; put TURN_SECRET "$(random)"; put SMTP_URL ''; put MAIL_FROM "\"open party <no-reply@${DOMAIN:-localhost}>\""
    if has node; then put WORKERS 'w1=http://worker:9400|http://streamer:9500'; else put WORKERS ''; fi
  else
    if has node; then put WORKER_SECRET "$J_WORKER"; put TURN_URLS "$J_URLS"; fi
    if has node || has turn; then put TURN_SECRET "$J_TURN"; fi
  fi
  if has api && [ "$MODE" != local ]; then put TURN_URLS "turn:$TURN_HOST:3478?transport=udp,turn:$TURN_HOST:3478?transport=tcp"; fi
  if has turn; then put TURN_PUBLIC_IP "$PUBLIC_IP"; has api || turn_from; fi
  if has node; then
    _rooms=$(min 4 $((_mem / 3))); [ "$_rooms" -ge 1 ] || _rooms=1
    put WORKER_MAX_SESSIONS "$_rooms"; put WORKER_MEMORY "$(min 10 $((_rooms * 5 / 2 + 1)))g"
  fi
  dc config -q || die "$(t 'The settings do not fit together (see above).' 'Ayarlar birbirine uymuyor (yukarıya bak).')"
  ok "$(t "Files and secrets are ready in $DIR" "Dosyalar ve gizli anahtarlar hazır: $DIR")"
  [ "$REMOTE" = 1 ] || put OP_REMOTE 0
  if [ "$START" = 1 ]; then up; if [ "$REMOTE" = 1 ] && can_remote; then remote_on; fi; fi
  after
}

up() {
  if [ "$(get OP_BUILD)" = 1 ]; then say "$(t 'Building the images. This takes a while...' 'İmajlar derleniyor. Biraz sürer...')"; dc build
  else say "$(t 'Downloading the images...' 'İmajlar indiriliyor...')"
    dc pull --policy missing || die "$(t 'Could not download the images. If they are private, run `docker login ghcr.io` first, or use --build.' 'İmajlar indirilemedi. Gizliyseler önce `docker login ghcr.io` çalıştır ya da --build kullan.')"; fi
  dc up -d --remove-orphans || die "$(t "Not everything could start (see above). Fix it, then run: $DIR/openparty start" "Her şey başlayamadı (yukarıya bak). Düzelttikten sonra çalıştır: $DIR/openparty start")"
  wait_api; ok "$(t 'Running' 'Çalışıyor')"
}
wait_api() {
  case ",$(get COMPOSE_PROFILES)," in *,api,*)
    _i=0; until dc exec -T backend bun -e "fetch('http://127.0.0.1:3000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))" >/dev/null 2>&1; do
      _i=$((_i + 1)); [ $_i -lt 60 ] || { dc logs --tail 20 backend; die "$(t 'The API did not start (see above).' 'API başlamadı (yukarıya bak).')"; }; sleep 2; done;; esac
}

after() {
  say; if [ "$MODE" = local ]; then say "  $B$(t 'Open' 'Aç'): http://app.openparty.localhost:$(get HTTP_PORT)$N"
    say "  $(t 'Rooms can start once Tor is connected, usually within a minute.' 'Odalar Tor bağlanınca açılır, genelde bir dakika içinde.')"
  elif [ -n "$DOMAIN" ]; then
    say "  $B$(t 'Point these names to this machine' 'Bu adları bu makineye yönlendir')$N: $(get OP_HOSTS)"
    if [ "$HTTPS" = 1 ]; then say "  $(t 'Open ports 80 and 443. Certificates arrive on their own once the names point here.' '80 ve 443 portlarını aç. Adlar buraya yönlenince sertifikalar kendiliğinden gelir.')"
    else say "  $(t 'Point your proxy to' 'Proxy'"'"'ni şuraya yönlendir'): http://127.0.0.1:$(get HTTP_PORT) $(t '(keep the Host header, allow WebSocket)' '(Host başlığını koru, WebSocket'"'"'e izin ver)')"; fi; fi
  if has turn; then say "  $(t 'Open these ports for TURN: 3478 (TCP and UDP) and 49160-65535 (UDP).' 'TURN için şu portları aç: 3478 (TCP ve UDP) ve 49160-65535 (UDP).')"; fi
  if has node && ! has api; then say "  $B$(t 'Now run this on the main server:' 'Şimdi ana sunucuda şunu çalıştır:')$N"; say "    openparty add-node ${NAME:-$(node_name)} $BIND"; fi
  if has api && { ! has node || { ! has turn && [ "$MODE" != local ]; }; }; then say "  $(t 'For the other machines, get a code with:' 'Diğer makineler için kodu şununla al:') $DIR/openparty code"; say "  $(t 'For a TURN server:' 'TURN sunucusu için:') $DIR/openparty code turn"; fi
  if has api && [ -n "$EMAIL" ]; then say "  $(t "Sign up with $EMAIL to become the admin." "$EMAIL ile kayıt ol, yönetici sen olursun.")"; fi
  say; say "  $D$(t 'Later' 'Sonrası'): $DIR/openparty status | logs | update | backup$N"; say
}
node_name() { hostname 2>/dev/null | tr 'A-Z' 'a-z' | tr -cd 'a-z0-9-' | cut -c1-32; }

# ---------- updates from the admin panel ----------
# No container gets to use Docker. The API and the streamer can only leave an empty file in ops/ask, and this machine's own
# service then runs the same `openparty update` you would. The file says nothing: whoever breaks into the panel can ask for the
# newest version, and for nothing else (and change the TURN secret, see below). A TURN machine hears it when it asks for its secrets. What the service tells them back is in ops/state, which they can only read.
unit() { _u=$(get OP_PROJECT); echo "${_u:-openparty}-updates"; }
can_remote() { [ "$(id -u)" = 0 ] && [ -d /run/systemd/system ] && command -v systemctl >/dev/null 2>&1; }
ops_dirs() { mkdir -p "$DIR/ops/ask" "$DIR/ops/state" "$DIR/ops/turn"; chmod 755 "$DIR/ops" "$DIR/ops/state" "$DIR/ops/turn"; [ -s "$DIR/ops/id" ] || random | cut -c1-16 > "$DIR/ops/id"; chown 1000:1000 "$DIR/ops/ask" 2>/dev/null || true; }   # 1000: who the containers run as
remote_on() {
  ops_dirs; cat > "/etc/systemd/system/$(unit).service" <<E
[Unit]
Description=Open Party: updates and TURN secrets from the admin panel
After=docker.service network-online.target
Wants=network-online.target

[Service]
Environment=HOME=/root
ExecStart=/bin/sh "$DIR/openparty" agent
Restart=always
RestartSec=10

[Install]
WantedBy=multi-user.target
E
  systemctl daemon-reload; systemctl enable -q "$(unit)"; systemctl restart "$(unit)"
}
remote_off() {
  if can_remote && [ -f "/etc/systemd/system/$(unit).service" ]; then
    systemctl disable -q --now "$(unit)" || true; rm -f "/etc/systemd/system/$(unit).service"; systemctl daemon-reload; fi
  rm -f "$DIR/ops/state/state.json" "$DIR/ops/ask/update"
}
step() { [ -z "${OP_AGENT:-}" ] || echo "$1" > "$DIR/ops/step"; }
running() {  # which build runs here, from the labels CI puts on the images
  REV='' MADE=''; for _s in backend streamer web site; do
    _c=$(dc ps -q "$_s" 2>/dev/null | head -1) || _c=''; [ -n "$_c" ] || continue
    _l=$(docker inspect -f '{{index .Config.Labels "org.opencontainers.image.revision"}}|{{index .Config.Labels "org.opencontainers.image.created"}}' "$_c" 2>/dev/null) || continue
    case "$_l" in *no\ value*) _l='|';; esac
    REV=$(printf '%s' "${_l%%|*}" | tr -cd 'a-f0-9'); MADE=$(printf '%s' "${_l#*|}" | tr -cd '0-9TZ:.+-'); break; done
  # A machine with only TURN runs none of our images: the files it downloaded last.
  if [ -z "$REV" ] && ! has api && ! has node && [ -s "$DIR/ops/version" ]; then _l=$(cat "$DIR/ops/version"); REV=$(printf '%s' "${_l%%|*}" | tr -cd 'a-f0-9'); MADE=$(printf '%s' "${_l#*|}" | tr -cd '0-9TZ:.+-'); fi
}
tell() {
  _st=''; [ "$PHASE" != working ] || _st=$(tr -cd 'a-z' < "$DIR/ops/step" 2>/dev/null) || _st=''
  _b=false; [ "$(get OP_BUILD)" != 1 ] || _b=true
  printf '{"id":"%s","at":%s,"phase":"%s","step":"%s","revision":"%s","created":"%s","built":%s,"error":"%s"}\n' "$ID" "$(date +%s)" "$PHASE" "$_st" "$REV" "$MADE" "$_b" "$ERR" > "$DIR/ops/state/new"
  mv -f "$DIR/ops/state/new" "$DIR/ops/state/state.json"
}
agent() {
  ops_dirs
  ID=$(cat "$DIR/ops/id"); PHASE=${OP_PHASE:-idle} ERR='' _n=0 _ask=$DIR/ops/ask/update
  while :; do
    [ $((_n % 6)) != 0 ] || running; [ $((_n % 3)) != 0 ] || sync_turn || true; _n=$((_n + 1)); tell
    if [ -e "$_ask" ] || [ -L "$_ask" ]; then
      PHASE=working ERR=''; echo backup > "$DIR/ops/step"; rm -f "$DIR/ops/result"; tell; rm -rf "$_ask"
      ( if OP_AGENT=1 sh "$DIR/openparty" update --yes > "$DIR/ops/update.log" 2>&1; then _r=ok; else _r=no; fi; echo $_r > "$DIR/ops/result.new"; mv "$DIR/ops/result.new" "$DIR/ops/result" ) &
      _p=$!; _i=0; while [ ! -f "$DIR/ops/result" ] && kill -0 "$_p" 2>/dev/null; do tell; [ $((_i % 3)) != 0 ] || report; _i=$((_i + 1)); sleep 2; done
      wait "$_p" 2>/dev/null || true
      # From here on with the new file.
      if [ "$(cat "$DIR/ops/result" 2>/dev/null)" = ok ]; then OP_PHASE='done'; export OP_PHASE; exec /bin/sh "$DIR/openparty" agent; fi
      PHASE=failed; ERR=$(grep -v '^[[:space:]]*$' "$DIR/ops/update.log" | tail -n 1 | sed 's/^✗ //' | tr '\n\t' '  ' | tr -d '\000-\037"\\' | cut -c1-300) || ERR=''; _n=0
    else sleep 5; fi
  done
}

# ---------- the TURN secret from the admin panel ----------
# The machine with TURN asks the API which secrets to take, so nobody has to sign in here to change it and no port is opened for
# it. In the same way it gets the key for letting rooms out through this machine, and hears that it should update. ops/turn.key is what it proves itself with (from the server code), ops/turn.from where the API is.
turn_name() { case ",$(get COMPOSE_PROFILES)," in *,turn,*) echo turn;; *,localturn,*) echo coturn;; esac; }
turn_admin() { _r=openparty.me; [ "$_t" = turn ] || _r=openparty.local; dc exec -T "$_t" turnadmin "$@" -r "$_r" -b /run/turn/db 2>/dev/null; }
turn_has() { turn_admin -S | sed -n 's/\[openparty\.[a-z]*\][[:space:]]*$//p'; }
# The code as the API makes it, so with what the panel says; older versions of the API can't.
api_code() { dc exec -T -e "KIND=$1" backend bun -e 'const { serverCode } = await import("/srv/src/turn.ts"); console.log("code " + await serverCode(process.env.KIND)); process.exit(0)' 2>/dev/null | sed -n 's/^code //p'; }
# The key for letting rooms out through this machine (turn-exit in compose.yml): there only while the panel wants that.
exit_has() { if [ -s "$DIR/ops/turn/exit" ]; then base64 < "$DIR/ops/turn/exit" | tr -d '\n' | sha256sum | cut -c1-12; else echo off; fi; }
exit_take() {  # exit_take LINE : 'off', or the key in base64
  case "$1" in '') return 0;; off) rm -f "$DIR/ops/turn/exit";;
    *) [ "$(printf '%s' "$1" | sha256sum | cut -c1-12)" != "$(exit_has)" ] || return 0
       ( umask 077; printf '%s' "$1" | base64 -d > "$DIR/ops/exit.new" ) 2>/dev/null || return 0
       chown 65534:65534 "$DIR/ops/exit.new" 2>/dev/null || return 0; mv -f "$DIR/ops/exit.new" "$DIR/ops/turn/exit"; _new=1;; esac
}
# How busy this machine is, for the Servers page: processor, memory, and what went through its internet connection since it started.
machine_load() {
  _if=$(awk '$2=="00000000"{print $1; exit}' /proc/net/route 2>/dev/null) || _if=''
  _net=$(sed 's/:/ /' /proc/net/dev 2>/dev/null | awk -v i="$_if" '$1==i{printf "rx=%s;tx=%s",$2,$10}') || _net=''
  _cpu=$(grep -c '^processor' /proc/cpuinfo 2>/dev/null) || _cpu=1
  awk -v c="$_cpu" -v l="$(cut -d' ' -f1 /proc/loadavg 2>/dev/null)" -v u="$(cut -d. -f1 /proc/uptime 2>/dev/null)" -v n="${_net:-rx=0;tx=0}" '$1=="MemTotal:"{t=$2}$1=="MemAvailable:"{f=$2}END{if(t)printf "cpus=%s;load=%s;mem=%.0f;free=%.0f;up=%s;%s",c,l,t*1024,f*1024,u,n}' /proc/meminfo 2>/dev/null || true
}
# How far an update is, for the panel. Only the service knows: PHASE and the rest are its own.
machine_state() { [ -n "${PHASE:-}" ] || return 0; _st=''; [ "$PHASE" != working ] || _st=$(tr -cd 'a-z' < "$DIR/ops/step" 2>/dev/null) || _st=''
  printf 'phase=%s;step=%s;rev=%s;made=%s;asked=%s;err=%s' "$PHASE" "$_st" "$REV" "$MADE" "$(cat "$DIR/ops/turn.asked" 2>/dev/null || true)" "$(printf '%s' "$ERR" | base64 | tr -d '\n')"; }
report() { if [ -n "$(turn_name)" ] && ! has api && [ -s "$DIR/ops/turn.key" ]; then ask_api "${_now:-}" >/dev/null || true; fi; }
ask_api() {  # ask_api SECRETS-IT-HAS : prints "secret ..." lines, an "exit ..." one, and "update ..." when the panel asks for that
  _have=$(for _s in $1; do printf '%s' "$_s" | sha256sum | cut -c1-12; done | tr '\n' ',')
  set -- "authorization: Bearer $(cat "$DIR/ops/turn.key")" "x-machine: $(cat "$DIR/ops/id")" "x-name: $(node_name)" "x-have: $_have" "x-exit: $(exit_has)" "x-ip: $(get TURN_PUBLIC_IP)" "x-load: $(machine_load)" "x-state: $(machine_state)"
  _url=$(cat "$DIR/ops/turn.from" 2>/dev/null || true)
  if has api; then _url=http://127.0.0.1:$(get HTTP_PORT); set -- "$@" "host: $(get API_URL | sed 's#^https*://##')"; fi
  # curl takes the headers from stdin, so the key is not in the list of processes.
  if command -v curl >/dev/null 2>&1; then { printf 'url = "%s/api/turn/sync"\nrequest = POST\n' "$_url"; for _h in "$@"; do printf 'header = "%s"\n' "$_h"; done; } | curl -fsS -m 10 -K - 2>/dev/null
  else for _h in "$@"; do set -- "$@" "--header=$_h"; shift; done; wget -qO- -T 10 --post-data='' "$@" "$_url/api/turn/sync" 2>/dev/null; fi
}
sync_turn() {
  _t=$(turn_name); [ -n "$_t" ] || return 0
  if [ ! -s "$DIR/ops/turn.key" ]; then
    has api || return 0   # a machine from before this: `openparty connect CODE`
    _c=$(api_code turn | base64 -d 2>/dev/null | cut -d'|' -f6); [ -n "$_c" ] || return 0
    ( umask 077; printf '%s\n' "$_c" > "$DIR/ops/turn.key" )
  fi
  _now=$(turn_has) || _now=''
  _new=''; _said=$(ask_api "$_now") || _said=''
  exit_take "$(printf '%s\n' "$_said" | sed -n 's/^exit //p' | grep -E '^[A-Za-z0-9+/=]+$')"
  _up=$(printf '%s\n' "$_said" | sed -n 's/^update //p' | grep -E '^[a-f0-9]{16}$' | head -n 1) || _up=''
  if [ -n "$_up" ] && [ -n "${PHASE:-}" ] && ! has api && [ "$_up" != "$(cat "$DIR/ops/turn.asked" 2>/dev/null)" ]; then echo "$_up" > "$DIR/ops/turn.asked"; : > "$DIR/ops/ask/update"; fi
  _want=$(printf '%s\n' "$_said" | sed -n 's/^secret //p' | grep -E '^[A-Za-z0-9_+/=.~-]{16,200}$') || _want=''
  [ -n "$_want" ] || return 0   # no answer: what is here stays
  if [ "$_want" != "$(cat "$DIR/ops/turn/secrets" 2>/dev/null)" ]; then
    ( umask 077; printf '%s\n' "$_want" > "$DIR/ops/turn.new" ); chown 65534:65534 "$DIR/ops/turn.new" 2>/dev/null || chmod 644 "$DIR/ops/turn.new"   # coturn runs as nobody
    mv -f "$DIR/ops/turn.new" "$DIR/ops/turn/secrets"; fi
  [ -n "$_now" ] || return 0   # not running: it reads the file when it starts
  for _s in $_want; do printf '%s\n' "$_now" | grep -qxF -- "$_s" || { turn_admin "--set-secret=$_s" >/dev/null && _new=1; }; done
  for _s in $_now; do printf '%s\n' "$_want" | grep -qxF -- "$_s" || turn_admin "--delete-secret=$_s" >/dev/null; done
  [ -z "$_new" ] || ask_api "$(turn_has)" >/dev/null   # it is in: the API may use it from now on
}

turn_from() {  # keeps what the code says about where new secrets come from
  [ -n "$J_KEY" ] && [ -n "$J_API" ] || return 0
  ops_dirs; ( umask 077; printf '%s\n' "$J_KEY" > "$DIR/ops/turn.key"; printf '%s\n' "$J_API" > "$DIR/ops/turn.from" )
}

# ---------- after installing ----------
here() {
  [ -n "$DIR" ] || DIR=$(cd "$(dirname "$(readlink -f "$0" 2>/dev/null || echo "$0")")" && pwd)
  [ -f "$DIR/.env" ] && [ -f "$DIR/deploy/compose.yml" ] || die "$(t "Open Party is not installed in $DIR." "$DIR içinde Open Party kurulu değil.")"
  PARTS=$(get COMPOSE_PROFILES | tr ',' ' ')
}
backup() {
  has api || die "$(t 'Only the machine with the API has data to back up.' 'Yedeklenecek veri yalnızca API'"'"'nin olduğu makinede var.')"
  mkdir -p "$DIR/backups"; chmod 700 "$DIR/backups"; _o=$DIR/backups/$(date +%Y-%m-%d-%H%M%S).tar.gz; work; _w=$TMP/backup; mkdir -p "$_w"; chmod 700 "$TMP"
  if own_db; then warn "$(t 'Your database is your own, so it is not in this backup. Back it up where it lives.' 'Veritabanı senin, bu yedeğe girmez. Onu bulunduğu yerde yedekle.')"; : > "$_w/database.dump"
  else dc exec -T postgres pg_dump -U "$(get POSTGRES_USER)" -Fc "$(get POSTGRES_DB)" > "$_w/database.dump"; [ -s "$_w/database.dump" ] || die "$(t 'The database could not be read.' 'Veritabanı okunamadı.')"; fi
  dc exec -T backend tar cf - -C /data uploads > "$_w/uploads.tar"; cp "$DIR/.env" "$_w/env"
  ( umask 077; tar czf "$_o" -C "$_w" database.dump uploads.tar env ); ok "$(t 'Backup' 'Yedek'): $_o"
  say "  $(t 'It holds your secrets too. Keep it somewhere safe.' 'İçinde gizli anahtarların da var. Güvenli bir yerde sakla.')"
}

ARGS=''; CMD=''
while [ $# -gt 0 ]; do
  case "$1" in
    --mode|--parts|--domain|--admin|--turn-host|--public-ip|--bind|--join|--name|--dir|--lang|--port|--db) [ $# -ge 2 ] || die "$1 ?";; esac
  case "$1" in
    --mode) MODE=$2; shift;; --parts) PARTS=$2; shift;; --domain) DOMAIN=$2; shift;; --admin) EMAIL=$2; shift;; --db) DB=$2; shift;;
    --turn-host) TURN_HOST=$2; shift;; --public-ip) PUBLIC_IP=$2; shift;; --bind) BIND=$2; shift;; --join) JOIN=$2; shift;;
    --name) NAME=$2; shift;; --port) HTTP_PORT=$2; shift;; --dir) DIR=$2; shift;; --lang) LANGUAGE=$2; shift;;
    --https) HTTPS=1;; --no-https) HTTPS=0;; --build) BUILD=1;; --yes|-y) YES=1;; --no-start) START=0;; --no-remote) REMOTE=0;; --insecure) INSECURE=1;; --data) ARGS="$ARGS --data";;
    -h|--help|help) help; exit 0;;
    -*) die "$(t "Unknown option: $1 (see --help)" "Bilinmeyen seçenek: $1 (bkz. --help)")";;
    *) if [ -z "$CMD" ]; then CMD=$1; else ARGS="$ARGS $1"; fi;;
  esac; shift
done
if [ -z "$CMD" ]; then case "$(basename "$0")" in openparty) CMD=status;; *) CMD=install;; esac; fi

# shellcheck disable=SC2086
set -- $ARGS
case "$CMD" in
  install) install;;
  status) here; dc ps;;
  logs) here; dc logs --tail 100 -f "$@";;
  start) here; dc up -d;;
  stop) here; dc stop;;
  restart) here; dc up -d --force-recreate "$@";;   # recreated, so a changed .env counts
  update) here; BUILD=$(get OP_BUILD)
    if command -v flock >/dev/null 2>&1; then exec 9>"$DIR/.update.lock"; flock -n 9 || die "$(t 'An update is already running.' 'Zaten bir güncelleme sürüyor.')"; fi
    step backup; if has api; then backup; fi
    step download; fetch new; place; if [ "$BUILD" = 1 ]; then dc build --pull; else dc pull; fi
    step start; dc up -d --remove-orphans
    # Their settings are files, which a plain `up` does not notice.
    for _s in $(dc ps --services); do case $_s in nginx|gate|caddy|turn|turn-exit) dc restart "$_s";; esac; done; wait_api
    # The versions this one replaced: only ours, and only those nothing uses any more.
    docker image prune -f --filter "label=org.opencontainers.image.source=https://github.com/$REPO" >/dev/null 2>&1 || true
    # When it is the service that updates, it starts over with the new file by itself.
    if [ -z "${OP_AGENT:-}" ] && [ "$(get OP_REMOTE)" != 0 ] && can_remote; then remote_on; fi; ok "$(t 'Up to date' 'Güncel')";;
  remote) here; case "${1:-}" in
      on) can_remote || die "$(t 'This needs root and systemd: run it with sudo, on Linux.' "Bunun için root ve systemd gerekir: Linux'ta sudo ile çalıştır.")"; put OP_REMOTE 1; remote_on; ok "$(t 'This machine can now be updated from the admin panel.' 'Bu makine artık yönetim panelinden güncellenebilir.')";;
      off) put OP_REMOTE 0; remote_off; ok "$(t 'The admin panel can no longer update this machine.' 'Yönetim paneli artık bu makineyi güncelleyemez.')";;
      *) die 'openparty remote on|off';; esac;;
  agent) here; agent;;
  connect) here; has turn && ! has api || die "$(t 'Run this on the machine that has TURN and not the API.' "Bunu TURN'ün olduğu, API'nin olmadığı makinede çalıştır.")"
    JOIN=${1:-}; [ -n "$JOIN" ] || die 'openparty connect CODE'; read_code
    [ -n "$J_KEY" ] && [ -n "$J_API" ] || die "$(t 'This code is from an older version, or the API has no https address. Update the API first and make a new code.' "Bu kod eski bir sürümden ya da API'nin https adresi yok. Önce API'yi güncelle, sonra yeni kod al.")"
    turn_from; put TURN_SECRET "$J_TURN"; rm -f "$DIR/ops/turn/secrets"; dc up -d --force-recreate turn; sleep 3; sync_turn || true
    [ -s "$DIR/ops/turn/secrets" ] || die "$(t "$J_API did not answer. Can this machine reach it?" "$J_API cevap vermedi. Bu makine ona ulaşabiliyor mu?")"
    if can_remote; then put OP_REMOTE 1; remote_on; ok "$(t 'Connected. From now on this machine takes a new secret from the admin panel by itself.' 'Bağlandı. Bu makine artık yeni şifreyi yönetim panelinden kendisi alır.')"
    else warn "$(t 'The secret matches now, but new ones are fetched by a service that needs root and systemd (sudo, on Linux).' "Şifre artık eşleşiyor, ama yenilerini alan servis root ve systemd ister (Linux'ta sudo).")"; fi;;
  backup) here; backup;;
  code) here; has api || die "$(t 'Run this on the machine with the API.' 'Bunu API'"'"'nin olduğu makinede çalıştır.')"
    _s=$(get WORKER_SECRET); [ "${1:-}" != turn ] || _s=''   # a TURN server has no use for the streaming secret
    _k=node; [ "${1:-}" != turn ] || _k=turn; _c=$(api_code "$_k") || _c=''
    if [ -n "$_c" ]; then say "$_c"; else   # the API is not running: what .env says
    printf 'op1|%s|%s|%s|%s' "$_s" "$(get TURN_SECRET)" "$(get TURN_URLS)" "$(get COOKIE_DOMAIN)" | base64 | tr -d '\n'; say
    say "$(t 'If you set TURN in the admin panel, take the code from there (Servers): this one has the values of .env.' 'TURN'"'"'ü yönetim panelinden ayarladıysan kodu oradan al (Sunucular): buradaki .env değerlerini taşır.')" >&2; fi
    warn "$(t 'This code holds secrets. Paste it only on your own machines.' 'Bu kodun içinde gizli anahtarlar var. Yalnızca kendi makinelerine yapıştır.')";;
  add-node) here; has api || die "$(t 'Run this on the machine with the API.' 'Bunu API'"'"'nin olduğu makinede çalıştır.')"
    [ $# = 2 ] || die 'openparty add-node NAME ADDRESS'
    printf '%s' "$1" | grep -Eq '^[a-z0-9-]{1,32}$' || die "$(t 'The name may hold a-z, 0-9 and -' 'Adda a-z, 0-9 ve - olabilir')"
    is_host "$2" || die "$(t "Not an address: $2" "Adres değil: $2")"
    _w=$(get WORKERS); case ",$_w" in *",$1="*) die "$(t "There is already a server named $1." "$1 adında bir sunucu zaten var.")";; esac
    put WORKERS "${_w:+$_w,}$1=http://$2:9400|http://$2:9500"; dc up -d backend; ok "$(t "$1 was added. Its state is in the admin panel under Servers." "$1 eklendi. Durumu yönetim panelinde, Sunucular bölümünde.")";;
  uninstall) here
    if [ "${1:-}" = --data ]; then _a=''; YES=''; ask _a "$(t 'This deletes accounts, rooms and uploads for good. Type "delete" to go on:' 'Hesaplar, odalar ve yüklemeler kalıcı olarak silinir. Devam için "sil" yaz:')" ''
      [ "$_a" = "$(t delete sil)" ] || die "$(t 'Nothing was deleted.' 'Hiçbir şey silinmedi.')"; remote_off; dc down -v; ! own_db || say "$(t 'Your own database was left as it is.' 'Kendi veritabanına dokunulmadı.')"; ok "$(t "Removed with its data. The folder $DIR is still there." "Verileriyle kaldırıldı. $DIR klasörü duruyor.")"
    else remote_off; dc down; ok "$(t "Removed. Your data and $DIR are kept; \`openparty start\` brings it back." "Kaldırıldı. Verilerin ve $DIR duruyor; \`openparty start\` geri getirir.")"; fi;;
  *) die "$(t "Unknown command: $CMD (see --help)" "Bilinmeyen komut: $CMD (bkz. --help)")";;
esac

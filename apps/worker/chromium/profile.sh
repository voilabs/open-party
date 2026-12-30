#!/bin/sh
# Build time: one start of Chromium, so that both extensions are installed in the profile every room begins with. Installed by
# policy alone they arrive only after the first window, which then opened on an empty page. $1: where the profile goes.
set -eu
export HOME=/tmp/seed DISPLAY=:9; mkdir -p "$HOME" "$1"
Xvfb :9 -screen 0 1280x720x24 -nolisten tcp >/dev/null 2>&1 & x=$!
sleep 1; chromium --no-sandbox --user-data-dir="$1" --no-first-run --disable-gpu --disable-dev-shm-usage --password-store=basic >/dev/null 2>&1 & c=$!
i=0; while [ "$(ls "$1/Default/Extensions" 2>/dev/null | grep -vc Temp)" -lt 2 ]; do i=$((i+1)); [ $i -lt 60 ] || { echo "Chromium did not install its extensions" >&2; exit 1; }; sleep 1; done
sleep 4; kill -TERM $c; wait $c || true; kill $x; wait $x || true
cd "$1"; keep=$(mktemp -d); mkdir -p "$keep/Default"
for f in "Local State" Default/Extensions "Default/Local Extension Settings" "Default/Extension State" "Default/Extension Rules" "Default/Extension Scripts" "Default/DNR Extension Rules" "Default/Managed Extension Settings" "Default/Service Worker" Default/Preferences "Default/Secure Preferences"; do [ ! -e "$f" ] || mv "$f" "$keep/$f"; done
rm -rf "$1" "$HOME"; mv "$keep" "$1"; chmod -R a+rX "$1"; du -sh "$1"

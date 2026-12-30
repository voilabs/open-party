#!/bin/sh
# Build time: one start of Chromium, so that both extensions are installed in the profile every room begins with. Installed by
# policy alone they arrive only after the first window, which then opened on an empty page. $1: where the profile goes. With
# `brave` as $2: Brave, one extension, and its advert lists, which it fetches here once and never in a room.
set -eu
bin=chromium want=2; rules=/etc/brave/policies/managed/ow.json
[ "${2:-}" != brave ] || { bin=brave-browser want=1; cp $rules /tmp/rules; sed -i 's/"ComponentUpdatesEnabled":false/"ComponentUpdatesEnabled":true/' $rules; }  # rooms never fetch them: only here
export HOME=/tmp/seed DISPLAY=:9; mkdir -p "$HOME" "$1"
Xvfb :9 -screen 0 1280x720x24 -nolisten tcp >/dev/null 2>&1 & x=$!
sleep 1; $bin --no-sandbox --user-data-dir="$1" --no-first-run --disable-gpu --disable-dev-shm-usage --password-store=basic >/dev/null 2>&1 & c=$!
i=0; while [ "$(ls "$1/Default/Extensions" 2>/dev/null | grep -vc Temp)" -lt $want ]; do i=$((i+1)); [ $i -lt 60 ] || { echo "$bin did not install its extensions" >&2; exit 1; }; sleep 1; done
# the lists everybody gets, and what they use
lists() { grep -l '"Brave Ad Block Updater\|"Brave Local Data' "$1"/*/*/manifest.json 2>/dev/null | cut -c$((${#1}+2))- | cut -d/ -f1; }
if [ $want = 1 ]; then i=0; while [ -z "$(find "$1" -name list.txt -size +1000k 2>/dev/null)" ] || [ ! -e "$1/mfddibmblmbccpadfndgakiopmmhebop" ]; do i=$((i+1)); [ $i -lt 90 ] || { echo "Brave did not get its advert lists" >&2; exit 1; }; sleep 1; done; sleep 12; mv /tmp/rules $rules; chmod a+r $rules; fi
sleep 4; kill -TERM $c; wait $c || true; kill $x; wait $x || true
cd "$1"; keep=$(mktemp -d); mkdir -p "$keep/Default"
for f in "Local State" Default/Extensions "Default/Local Extension Settings" "Default/Extension State" "Default/Extension Rules" "Default/Extension Scripts" "Default/DNR Extension Rules" "Default/Managed Extension Settings" "Default/Service Worker" Default/Preferences "Default/Secure Preferences" $(lists .); do [ ! -e "$f" ] || mv "$f" "$keep/$f"; done
rm -rf "$1" "$HOME"; mv "$keep" "$1"; chmod -R a+rX "$1"; du -sh "$1"

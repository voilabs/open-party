#!/bin/sh
# Puts Open Party into your own folders (no root): the program, its icon and its place in the menu.
#   ./install.sh            install, or replace an older one
#   ./install.sh remove     take it away again (your settings stay)
set -eu
here=$(cd "$(dirname "$0")" && pwd)
bin="$HOME/.local/bin"; data="${XDG_DATA_HOME:-$HOME/.local/share}"
menu="$data/applications/me.openparty.desktop.desktop"; icon="$data/icons/hicolor/256x256/apps/openparty.png"
fresh() { command -v update-desktop-database >/dev/null 2>&1 && update-desktop-database -q "$data/applications" || true; }
case "${1:-install}" in
  install)
    mkdir -p "$bin" "$(dirname "$menu")" "$(dirname "$icon")"
    # Beside it first, then over it: this also works while the old one is running.
    cp "$here/openparty" "$bin/.openparty.new"; chmod 755 "$bin/.openparty.new"; mv -f "$bin/.openparty.new" "$bin/openparty"
    cp "$here/openparty.png" "$icon"
    # The whole path, because ~/.local/bin is not on every system's PATH.
    p=$(printf '%s' "$bin/openparty" | sed 's/[&|\\]/\\&/g'); sed "s|^Exec=.*|Exec=\"$p\"|" "$here/openparty.desktop" > "$menu"; fresh
    echo "Open Party is installed. Find it in your menu, or run: $bin/openparty";;
  remove) rm -f "$bin/openparty" "$bin/openparty.old" "$menu" "$icon"; fresh; echo "Open Party is removed. Your settings are still in ${XDG_CONFIG_HOME:-$HOME/.config}/open-party";;
  *) echo "Usage: ./install.sh [remove]" >&2; exit 2;;
esac

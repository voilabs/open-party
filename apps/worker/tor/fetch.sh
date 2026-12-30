#!/bin/sh
# Build time: the current Tor Browser, only if it is signed by the Tor Project's own key. $1: where it goes.
set -eu
[ "$(uname -m)" = x86_64 ] || { echo "Tor Browser: no build for $(uname -m), left out"; mkdir -p "$1"; exit 0; }
KEY=EF6E286DDA85EA2A4BA7DE684E2C6E8793298290
at=$(curl -fsSL https://aus1.torproject.org/torbrowser/update_3/release/download-linux-x86_64.json | sed -n 's/.*"binary" *: *"\([^"]*\)".*/\1/p')
case "$at" in https://dist.torproject.org/torbrowser/*) ;; *) echo "Tor Browser: unexpected address: $at" >&2; exit 1 ;; esac
cd "$(mktemp -d)"; curl -fsSL -o tb.tar.xz "$at"; curl -fsSL -o tb.asc "$at.asc"
export GNUPGHOME="$PWD/gpg"; mkdir -m 700 "$GNUPGHOME"
curl -fsSL "https://openpgpkey.torproject.org/.well-known/openpgpkey/torproject.org/hu/kounek7zrdx745qydx6p59t9mqjpuhdf?l=torbrowser" | gpg --batch --quiet --import
gpg --batch --status-fd 1 --verify tb.asc tb.tar.xz 2>/dev/null | grep -q "^\[GNUPG:\] VALIDSIG .*$KEY\$" || { echo "Tor Browser: the signature is not the Tor Project's" >&2; exit 1; }
mkdir -p "$1"; tar -xJf tb.tar.xz -C "$1" --strip-components=1
chmod -R a+rX "$1"
rm -rf "$1/Browser/TorBrowser/Tor" "$1/Browser/updater"   # rooms go out through our own Tor
echo "Tor Browser ${at##*x86_64-}" | sed 's/\.tar\.xz$//' > "$1/version"

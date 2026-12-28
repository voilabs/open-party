#!/usr/bin/env bash
# Puts the built program into dist/ the way each system expects it. Run after `cargo build --release`.
set -euo pipefail
cd "$(dirname "$0")/.."
version=$(sed -n 's/^version = "\(.*\)"/\1/p' Cargo.toml | head -1)
rm -rf dist; mkdir -p dist

case "$(uname -s)" in
  Darwin)
    bin=out/openparty; [ -f "$bin" ] || bin=target/release/openparty
    tmp=$(mktemp -d); app="$tmp/dmg/Open Party.app"; icons="$tmp/icon.iconset"
    mkdir -p "$app/Contents/MacOS" "$app/Contents/Resources" "$icons"
    cp "$bin" "$app/Contents/MacOS/openparty"; chmod +x "$app/Contents/MacOS/openparty"
    sed "s/@VERSION@/$version/g" packaging/Info.plist > "$app/Contents/Info.plist"
    for n in 16 32 128 256; do
      sips -z $n $n assets/app/icon.png --out "$icons/icon_${n}x${n}.png" >/dev/null
      sips -z $((n * 2)) $((n * 2)) assets/app/icon.png --out "$icons/icon_${n}x${n}@2x.png" >/dev/null
    done
    iconutil -c icns "$icons" -o "$app/Contents/Resources/icon.icns"
    # Not signed by a known developer: this only seals the bundle, so macOS still asks before the first start.
    codesign --force --deep --sign - "$app"
    ln -s /Applications "$tmp/dmg/Applications"
    archs=$(lipo -archs "$bin"); case "$archs" in *" "*) archs=universal;; esac
    hdiutil create -volname "Open Party" -srcfolder "$tmp/dmg" -ov -format UDZO "dist/open-party-$version-macos-$archs.dmg"
    ;;
  Linux)
    name="open-party-$version-linux-$(uname -m)"; tmp=$(mktemp -d); mkdir "$tmp/$name"
    cp target/release/openparty packaging/openparty.desktop packaging/install.sh "$tmp/$name/"; chmod +x "$tmp/$name/install.sh"; cp assets/app/icon.png "$tmp/$name/openparty.png"
    tar czf "dist/$name.tar.gz" -C "$tmp" "$name"
    ;;
  *)
    # The program is its own setup (src/setup.rs). Copies already out there look for a name that ends in -windows-x64.exe.
    cp target/release/openparty.exe "dist/open-party-setup-$version-windows-x64.exe"
    ;;
esac
ls -l dist

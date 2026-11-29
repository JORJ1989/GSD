#!/bin/sh
# Builds desktop/windows/GSD.exe with the whole app inside. Needs Go 1.21+. No network access is needed.
set -e
ROOT=$(cd "$(dirname "$0")/.." && pwd)
W="$ROOT/desktop/windows"
rm -rf "$W/app" && mkdir -p "$W/app"
cp "$ROOT/index.html" "$W/app/" && cp -r "$ROOT/css" "$ROOT/js" "$W/app/"
cd "$W" && CGO_ENABLED=0 GOOS=windows GOARCH=amd64 go build -trimpath -ldflags "-s -w" -o GSD.exe .
rm -rf "$W/app"
echo "Built $W/GSD.exe"

#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
APP_NAME="Lyric Canvas.app"
APP_OUT="/Users/ranveergulati/Downloads/${APP_NAME}"
CONTENTS="${APP_OUT}/Contents"
MACOS_DIR="${CONTENTS}/MacOS"
RESOURCES_DIR="${CONTENTS}/Resources"
WEB_DIR="${RESOURCES_DIR}/web"
ICONSET_DIR="${PROJECT_DIR}/macos/AppIcon.iconset"

echo "1) Building web bundle..."
cd "${PROJECT_DIR}"
npm run build

echo "2) Creating .app bundle structure..."
pkill -x LyricCanvas >/dev/null 2>&1 || true
sleep 0.2
rm -rf "${APP_OUT}"
mkdir -p "${MACOS_DIR}" "${WEB_DIR}"

echo "3) Copying web bundle..."
cp -R "${PROJECT_DIR}/dist/." "${WEB_DIR}/"
cp "${PROJECT_DIR}/macos/Info.plist" "${CONTENTS}/Info.plist"

echo "4) Generating AppIcon.icns..."
export CLANG_MODULE_CACHE_PATH="/tmp/lyric-canvas-clang-cache"
mkdir -p "${CLANG_MODULE_CACHE_PATH}" "/tmp/lyric-canvas-swift-cache"
rm -rf "${ICONSET_DIR}"
swift -module-cache-path /tmp/lyric-canvas-swift-cache "${PROJECT_DIR}/macos/make_icon.swift" "${RESOURCES_DIR}/AppIcon.icns"

echo "5) Compiling native Swift wrapper..."
swiftc -O \
  -target arm64-apple-macosx13.0 \
  -module-cache-path /tmp/lyric-canvas-swift-cache \
  -framework Cocoa \
  -framework QuartzCore \
  -framework WebKit \
  -framework ScreenCaptureKit \
  -framework CoreMedia \
  -framework AVFoundation \
  "${PROJECT_DIR}/macos/main.swift" \
  -o "${MACOS_DIR}/LyricCanvas"

echo "6) Ad-hoc codesigning app bundle..."
codesign --force --deep --sign - "${APP_OUT}"

echo "Done! Built ${APP_OUT}"

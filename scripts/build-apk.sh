#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────
# CampusKart — Build the Android APK from the Capacitor project
#
# Usage:
#   bash scripts/build-apk.sh          # debug APK (default)
#   bash scripts/build-apk.sh release  # release APK (needs keystore)
#
# Output: public/campuskart.apk (served by the website's download button)
# ─────────────────────────────────────────────────────────────
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"
BUILD_TYPE="${1:-debug}"

cd "$PROJECT_DIR"

# --- Resolve JAVA_HOME (prefer JDK 21, then JDK 17) ---
if [ -z "${JAVA_HOME:-}" ]; then
  if [ -d "/opt/homebrew/opt/openjdk@21" ]; then
    export JAVA_HOME="/opt/homebrew/opt/openjdk@21"
  elif [ -d "/usr/local/opt/openjdk@21" ]; then
    export JAVA_HOME="/usr/local/opt/openjdk@21"
  elif [ -d "/opt/homebrew/opt/openjdk@17" ]; then
    export JAVA_HOME="/opt/homebrew/opt/openjdk@17"
  elif command -v /usr/libexec/java_home &>/dev/null; then
    export JAVA_HOME="$(/usr/libexec/java_home 2>/dev/null || true)"
  fi
fi

# --- Resolve ANDROID_HOME ---
export ANDROID_HOME="${ANDROID_HOME:-$HOME/Library/Android/sdk}"

echo "━━━ Environment ━━━"
echo "  JAVA_HOME:    ${JAVA_HOME:-NOT SET}"
echo "  ANDROID_HOME: ${ANDROID_HOME}"
echo ""

echo "━━━ Step 1/4: Syncing Capacitor → Android ━━━"
npx cap sync android

echo ""
echo "━━━ Step 2/4: Building Android APK ($BUILD_TYPE) ━━━"
cd android

if [ "$BUILD_TYPE" = "release" ]; then
  ./gradlew assembleRelease
  APK_PATH="app/build/outputs/apk/release/app-release.apk"
else
  ./gradlew assembleDebug
  APK_PATH="app/build/outputs/apk/debug/app-debug.apk"
fi

cd "$PROJECT_DIR"

echo ""
echo "━━━ Step 3/4: Copying APK to public/ ━━━"
if [ -f "public/farzii.apk" ]; then
  echo "  → Backing up old APK to public/farzii.apk.bak"
  mv public/farzii.apk public/farzii.apk.bak
fi
cp "android/$APK_PATH" public/farzii.apk
cp "android/$APK_PATH" public/campuskart.apk

APK_SIZE=$(du -h public/farzii.apk | cut -f1)
echo ""
echo "━━━ Step 4/4: Done! ━━━"
echo "  APK: public/farzii.apk ($APK_SIZE)"
echo "  Type: $BUILD_TYPE"
echo ""
echo "  Users can download from: https://www.farzii.store/farzii.apk"

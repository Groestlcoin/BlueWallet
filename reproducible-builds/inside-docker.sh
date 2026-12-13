#!/usr/bin/env bash
set -euo pipefail

umask 022

npm config set fetch-timeout 600000
npm config set fetch-retries 5
npm config set fetch-retry-mintimeout 20000
npm config set fetch-retry-maxtimeout 120000

npm ci --omit=dev

cd android
./gradlew --no-daemon --no-build-cache assembleRelease

SOURCE_MAP="app/build/generated/sourcemaps/react/release/index.android.bundle.map"
if [[ ! -f "$SOURCE_MAP" ]]; then
  echo "Expected Android Hermes source map not found: $SOURCE_MAP" >&2
  exit 1
fi
cp "$SOURCE_MAP" /build/index.android.bundle.map

APK_UNSIGNED="app/build/outputs/apk/release/app-release-unsigned.apk"
APK_SIGNED="/tmp/app-release-signed.apk"
KEYSTORE="/tmp/keystore.jks"

if [ -n "${KEYSTORE_FILE_BASE64:-}" ] || [ -n "${KEYSTORE_FILE_HEX:-}" ]; then
  : "${KEYSTORE_PASSWORD:?KEYSTORE_PASSWORD must be set when signing with a keystore}"
  KEY_PASSWORD="${KEY_PASSWORD:-$KEYSTORE_PASSWORD}"
  export KEY_PASSWORD

  if [ -n "${KEYSTORE_FILE_BASE64:-}" ]; then
    printf "%s" "$KEYSTORE_FILE_BASE64" | base64 --decode > "$KEYSTORE"
  else
    printf "%s" "$KEYSTORE_FILE_HEX" | xxd -r -p > "$KEYSTORE"
  fi

  apksigner sign \
    --ks "$KEYSTORE" \
    --ks-pass env:KEYSTORE_PASSWORD \
    --key-pass env:KEY_PASSWORD \
    --deterministic-dsa-signing \
    --out "$APK_SIGNED" \
    "$APK_UNSIGNED"
else
  keytool -genkeypair \
    -keystore "$KEYSTORE" \
    -storepass password \
    -keypass password \
    -alias temp-key \
    -keyalg RSA \
    -keysize 2048 \
    -validity 1 \
    -dname "CN=Temporary,O=Build,C=US"

  apksigner sign \
    --ks "$KEYSTORE" \
    --ks-key-alias temp-key \
    --ks-pass pass:password \
    --key-pass pass:password \
    --deterministic-dsa-signing \
    --out "$APK_SIGNED" \
    "$APK_UNSIGNED"
fi

apksigner verify --verbose "$APK_SIGNED"

cp "$APK_SIGNED" /build/Bluewallet-latest.apk

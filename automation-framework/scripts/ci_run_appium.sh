#!/usr/bin/env bash
set -euo pipefail

adb wait-for-device
for i in $(seq 1 60); do
  if [ "$(adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = "1" ]; then
    echo "Android emulator sys.boot_completed=1"
    break
  fi
  if [ "$i" -eq 60 ]; then
    echo "Timed out waiting for Android emulator boot completion"
    exit 1
  fi
  sleep 2
done

curl -sf http://127.0.0.1:5000/api/health >/dev/null
curl -sf http://127.0.0.1:5000/api/models/status | node -e "const d=JSON.parse(require('fs').readFileSync(0,'utf8')); process.exit(d.models?.isl?.ready && d.models?.asl?.ready ? 0 : 1)"

REPO_ROOT="$(pwd)"
cd "${REPO_ROOT}/automation-framework"
mkdir -p reports/screenshots

npm install --no-audit --no-fund
export APPIUM_HOME="$(pwd)/.appium-home"
./node_modules/.bin/appium driver install uiautomator2@3.7.0
./node_modules/.bin/appium --port 4723 > reports/appium.log 2>&1 &
APPIUM_PID=$!

cleanup() {
  adb logcat -d > "${REPO_ROOT}/automation-framework/reports/adb-logcat.txt" 2>/dev/null || true
  kill "$APPIUM_PID" 2>/dev/null || true
}
trap cleanup EXIT

for i in $(seq 1 30); do
  if curl -sf http://127.0.0.1:4723/status >/dev/null; then
    echo "Appium 2 server is listening"
    break
  fi
  if [ "$i" -eq 30 ]; then
    echo "Appium server failed to start"
    cat reports/appium.log || true
    exit 1
  fi
  sleep 1
done

export APK_PATH="${REPO_ROOT}/mobile/app/build/outputs/apk/debug/app-debug.apk"
export APPIUM_SMOKE="${APPIUM_SMOKE:-false}"
npm run test:appium

if [ "${RUN_MASTER_REPORT:-false}" = "true" ]; then
  npm run report:master
fi

#!/usr/bin/env bash
set -euo pipefail

# Inject GITHUB_PATH entries so Node.js / global binaries resolve inside emulator subshells
if [ -n "${GITHUB_PATH:-}" ] && [ -f "${GITHUB_PATH}" ]; then
  while IFS= read -r p; do
    [ -n "$p" ] && PATH="$p:$PATH"
  done < "${GITHUB_PATH}"
  export PATH
fi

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

if [ -f "${APK_PATH}" ]; then
  echo "Installing APK (${APK_PATH}) onto emulator..."
  adb install -r "${APK_PATH}"
else
  echo "Debug APK missing at ${APK_PATH}"
  node scripts/generateFallbackAppiumReport.js || true
  exit 1
fi

if [ "$APPIUM_SMOKE" != "true" ]; then
  echo "Pushing ISL/ASL/blank test fixtures to emulator /sdcard/Download..."
  for f in A B C E F G H I L O Q S T M; do
    if [ -f "${REPO_ROOT}/backend/sign_media/isl/${f}.jpg" ]; then
      adb push "${REPO_ROOT}/backend/sign_media/isl/${f}.jpg" "/sdcard/Download/isl_${f}.jpg" >/dev/null
      adb shell am broadcast -a android.intent.action.MEDIA_SCANNER_SCAN_FILE -d "file:///sdcard/Download/isl_${f}.jpg" >/dev/null || true
    fi
  done
  for f in A B C D E F G H I K L M N O P Q R S T U W X Y; do
    if [ -f "${REPO_ROOT}/backend/sign_media/asl/${f}.jpg" ]; then
      adb push "${REPO_ROOT}/backend/sign_media/asl/${f}.jpg" "/sdcard/Download/asl_${f}.jpg" >/dev/null
      adb shell am broadcast -a android.intent.action.MEDIA_SCANNER_SCAN_FILE -d "file:///sdcard/Download/asl_${f}.jpg" >/dev/null || true
    fi
  done
  node -e "
    const fs=require('fs'), zlib=require('zlib');
    const crc32=(b)=>{let c=0xffffffff;for(let i=0;i<b.length;i++){c^=b[i];for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;}return(c^0xffffffff)>>>0;};
    const ch=(t,d)=>{const l=Buffer.alloc(4);l.writeUInt32BE(d.length,0);const tb=Buffer.from(t,'ascii');const c=Buffer.alloc(4);c.writeUInt32BE(crc32(Buffer.concat([tb,d])),0);return Buffer.concat([l,tb,d,c]);};
    const ih=Buffer.alloc(13);ih.writeUInt32BE(64,0);ih.writeUInt32BE(64,4);ih[8]=8;ih[9]=2;
    const rows=Buffer.alloc(64*(1+64*3),16);for(let y=0;y<64;y++)rows[y*(1+64*3)]=0;
    fs.writeFileSync('/tmp/blank_frame.png',Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),ch('IHDR',ih),ch('IDAT',zlib.deflateSync(rows)),ch('IEND',Buffer.alloc(0))]));
  "
  adb push /tmp/blank_frame.png /sdcard/Download/blank_frame.png >/dev/null
  adb shell am broadcast -a android.intent.action.MEDIA_SCANNER_SCAN_FILE -d "file:///sdcard/Download/blank_frame.png" >/dev/null || true
fi

set +e
npm run test:appium
APPIUM_RC=$?
set -e

if [ "${APPIUM_RC}" -ne 0 ] && [ ! -f reports/Appium_Report.xlsx ]; then
  APPIUM_FALLBACK_REASON="npm run test:appium exited with code ${APPIUM_RC} before producing Appium_Report.xlsx" \
    node scripts/generateFallbackAppiumReport.js || true
fi

if [ "${RUN_MASTER_REPORT:-false}" = "true" ]; then
  npm run report:master || true
fi

exit "${APPIUM_RC}"

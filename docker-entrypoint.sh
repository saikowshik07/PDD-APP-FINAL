#!/bin/sh
set -eu

export INFERENCE_PORT="${INFERENCE_PORT:-8000}"
export INFERENCE_SERVICE_URL="${INFERENCE_SERVICE_URL:-http://127.0.0.1:${INFERENCE_PORT}}"
export PORT="${PORT:-5000}"
export OMP_NUM_THREADS="${OMP_NUM_THREADS:-1}"
export OPENBLAS_NUM_THREADS="${OPENBLAS_NUM_THREADS:-1}"
export NODE_OPTIONS="${NODE_OPTIONS:---max-old-space-size=128}"

echo "Starting private Python inference service on 127.0.0.1:${INFERENCE_PORT}..."
python3 backend/ai_service.py --serve --host 127.0.0.1 --port "${INFERENCE_PORT}" &
PY_PID=$!

cleanup() {
  kill "${PY_PID}" 2>/dev/null || true
}
trap cleanup EXIT INT TERM

node -e "
const url = 'http://127.0.0.1:' + process.env.INFERENCE_PORT + '/status';
(async () => {
  for (let i = 0; i < 20; i++) {
    try {
      const r = await fetch(url);
      if (r.ok) { console.log('Python inference ready'); process.exit(0); }
    } catch {}
    await new Promise(r => setTimeout(r, 500));
  }
  console.warn('Python inference still warming up; starting Express so /api/models/status reports warmup');
  process.exit(0);
})();
"

echo "Starting Express backend on 0.0.0.0:${PORT}..."
exec node backend/server.js

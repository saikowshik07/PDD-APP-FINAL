# SignVision AI — Performance Report

## Summary

The application has three performance-critical issues that affect the user experience on every session:
1. TensorFlow.js model training runs on every page load (5–10s freeze)
2. No code splitting — the entire app loads upfront for anonymous visitors
3. Synchronous file I/O on every backend request

---

## Web Performance

### PERF-WEB-001 — TF.js Model Training Blocks UI (CRITICAL)

**Location**: `DashboardView.jsx:197-288`  
**Impact**: 5–10 second main-thread block on every DashboardView mount  
**Root Cause**: A sequential neural network (`dense(64) → dense(32) → dense(15, softmax)`) is trained from scratch on 1,500 synthetic samples for 60 epochs, every time the dashboard loads.

**Fix — Cache Trained Model in IndexedDB**:
```js
const MODEL_KEY = 'indexeddb://signvision-gesture-v1';

const loadOrTrainModel = async (tf) => {
  // Try loading saved model first
  try {
    const model = await tf.loadLayersModel(MODEL_KEY);
    console.log('Gesture model loaded from cache.');
    return model;
  } catch {
    // Not cached yet — train and save
    const model = await trainGestureModel(tf);
    await model.save(MODEL_KEY);
    console.log('Gesture model trained and cached.');
    return model;
  }
};
```

This means the 60-epoch training runs only ONCE per browser. Subsequent sessions load in milliseconds.

### PERF-WEB-002 — No Code Splitting

**Current**: Single `index-D9broHlD.js` bundle loaded for all pages  
**Impact**: Anonymous landing page visitors load Three.js, TensorFlow.js refs, avatar GL presets, and all dashboard logic

**Target**: Lazy-load feature modules:
```jsx
// App.jsx
const DashboardView = React.lazy(() => import('./features/dashboard/DashboardView'));
const MobileView = React.lazy(() => import('./features/mobile-demo/MobileView'));
const AuthView = React.lazy(() => import('./features/auth/AuthView'));

// Wrap in Suspense
<Suspense fallback={<LoadingSpinner />}>
  {currentView === 'dashboard' && <DashboardView ... />}
</Suspense>
```

Expected: landing page bundle size drops by ~60%.

### PERF-WEB-003 — CDN Libraries Block Rendering

**Current**: Three.js (~600KB), TensorFlow.js (~900KB), MediaPipe loaded via `<script>` tags in `index.html` with no `defer`/`async`.

**Fix**:
```html
<!-- Defer non-critical scripts -->
<script defer src="https://cdn.jsdelivr.net/npm/three@..."></script>
<script defer src="https://cdn.jsdelivr.net/npm/@tensorflow/..."></script>
```
Or better: Import Three.js as an npm package and let Vite handle code splitting:
```
npm install three
```
Three.js via npm allows Vite to tree-shake and split it into a separate chunk that only loads on the avatar page.

### PERF-WEB-004 — Avatar GLB Files Not Compressed

**Current**: `male.glb`, `female.glb` loaded without compression headers  
**Fix**: Add proper cache headers in Vite config and ensure server sends `Content-Encoding: gzip` or `br` for `.glb` files.

```js
// vite.config.js
import viteCompression from 'vite-plugin-compression';

export default {
  plugins: [
    react(),
    viteCompression({ algorithm: 'brotliCompress' })
  ]
}
```

### PERF-WEB-005 — Render Animation Loops Not Paused on Tab Hidden

**Current**: `requestAnimationFrame` loops continue running when the tab is in the background.  
**Fix**:
```js
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    cancelAnimationFrame(animationFrameIdRef.current);
  } else {
    animationFrameIdRef.current = requestAnimationFrame(render);
  }
});
```

### PERF-WEB-006 — Unvirtualized History Lists

**Current**: `backendHistory` and `sosHistoryList` render ALL items in the DOM.  
**Impact**: With 1000+ history entries, the DOM becomes extremely large.  
**Fix**: Add windowing with a simple approach — show only the last 50 items by default, with a "Load More" button. For large datasets, use `@tanstack/react-virtual`.

### PERF-WEB-007 — GPS Watcher Starts on SOS Tab, Potential Memory Leak

**Current**: `startGPSWatching()` starts on entering the SOS subview. Cleanup depends on `activeSubview` dependency in `useEffect`. If navigation bypasses the effect cleanup, the watcher leaks.

**Fix**: Use a dedicated `useGPS()` hook that returns `{ latitude, longitude, accuracy, status }` and internally manages watcher lifecycle with `useEffect` cleanup:
```js
export function useGPS(enabled) {
  useEffect(() => {
    if (!enabled) return;
    const id = navigator.geolocation.watchPosition(onSuccess, onError, options);
    return () => navigator.geolocation.clearWatch(id);
  }, [enabled]);
}
```

---

## Mobile (Simulator) Performance

### PERF-MOB-001 — Mobile SOS Uses Hardcoded Location

**Current** (`MobileView.jsx:259`):
```js
const message = `Location: Narayanguda, Hyderabad\nCoordinates: ${latitude}, ${longitude}`;
```
The address is hardcoded as "Narayanguda, Hyderabad" regardless of actual GPS position. Only the coordinates are dynamic.

**Fix**: Use the actual Nominatim reverse geocode response from `useGPS()`, or at minimum, include only the real coordinates in the message.

### PERF-MOB-002 — Mobile Camera Loop Doesn't Use Real MediaPipe

The `startMobileSkeletonLoop()` always runs the procedural simulation. The real `window.Hands` MediaPipe is only used in `DashboardView`. The mobile view has no ML inference.

**Recommendation**: Document this explicitly as "visual demo" or share the `useGestureClassifier` hook.

---

## Backend Performance

### PERF-BACK-001 — Synchronous File I/O Blocks Event Loop (HIGH)

**Location**: `backend/server.js:183-196`  
**Evidence**:
```js
function readDB() {
  const data = fs.readFileSync(DB_FILE, 'utf-8');  // BLOCKING
  return JSON.parse(data);
}

function writeDB(data) {
  fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));  // BLOCKING
}
```

**Impact**: Every API request reads the entire JSON file synchronously, blocking all other concurrent requests. Under 10 concurrent users, response times will degrade significantly.

**Fix**: Migrate to Supabase (async, non-blocking). If keeping file DB for development, use async versions:
```js
import { readFile, writeFile } from 'fs/promises';

async function readDB() {
  const data = await readFile(DB_FILE, 'utf-8');
  return JSON.parse(data);
}
```

### PERF-BACK-002 — Full DB File Read on Every Request

**Impact**: With 10,000 users, `db.json` would be several MB. Reading it fully on every `/api/users/profile` call is O(n) search in a flat array.

**Fix**: Supabase uses PostgreSQL with indexed queries. `SELECT * FROM users WHERE id = $1` is O(log n) with an index.

### PERF-BACK-003 — Rate Limiter Memory Leak

**Location**: `backend/server.js:199-213`  
**Evidence**: `rateLimitStore` is a Map that grows indefinitely. Old timestamps are cleaned for active IPs but inactive IPs' entries are never removed.

**Fix** (interim):
```js
// Periodically clean up entries older than the window
setInterval(() => {
  const now = Date.now();
  for (const [ip, timestamps] of rateLimitStore.entries()) {
    const fresh = timestamps.filter(t => now - t < 60000);
    if (fresh.length === 0) rateLimitStore.delete(ip);
    else rateLimitStore.set(ip, fresh);
  }
}, 60000);
```
Or use `express-rate-limit` with `MemoryStore` (handles cleanup internally).

### PERF-BACK-004 — No Response Compression

**Current**: Backend sends uncompressed JSON responses.  
**Fix** (Express):
```js
import compression from 'compression';
app.use(compression());
```

---

## Bundle Size Estimate

| Resource | Current Estimate | Target |
|----------|-----------------|--------|
| JS bundle (initial) | ~800KB (all views + deps) | ~150KB (landing only) |
| Three.js | ~600KB via CDN (always loaded) | ~300KB (lazy, tree-shaken) |
| TF.js | ~900KB via CDN (always loaded) | Lazy-loaded on dashboard |
| MediaPipe | ~3MB via CDN | Lazy-loaded on sign detection |
| GLB models | ~5-10MB per model | Lazy + compressed |

---

## Performance Targets (Production)

| Metric | Current | Target |
|--------|---------|--------|
| First Contentful Paint (landing) | ~4-6s | < 1.5s |
| Time to Interactive (dashboard) | ~10-15s (TF training) | < 3s |
| API response time (GET profile) | ~50ms (file I/O) | < 30ms (Supabase) |
| Gesture classification latency | 5ms (simulated) | < 50ms (real) |
| Bundle size (initial JS) | ~800KB | < 200KB |

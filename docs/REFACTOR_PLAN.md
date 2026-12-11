# SignVision AI — Refactor Plan

## Current State → Target State

| Dimension | Current | Target |
|-----------|---------|--------|
| Frontend routing | Hash-based, custom | Hash-based (kept), cleaner state |
| Frontend structure | 6 flat components, 1 is 2786 lines | Feature folders, ~12 focused components |
| State management | All in App.jsx, prop drilling | Co-located per feature, shared hooks |
| API URL | Hardcoded `http://localhost:5000` | `import.meta.env.VITE_API_URL` |
| Backend framework | Native `http` module | Express + Helmet + cors |
| Authentication | Custom JWT + OTP bypass | `jsonwebtoken` + no client-side bypass |
| Database | Flat JSON file | Supabase (PostgreSQL + RLS) |
| Secrets | In `.env` + `render.yaml` | Environment variables, never committed |
| Duplicate logic | OTP ×4, SOS ×2, Contacts ×2, TTS ×2 | Shared hooks/components |
| Dead code | 30+ scratch files, 4 unused packages | Removed |
| Assets | Triplicated in root, public, dist | Single location in `apps/web/public/` |
| Build artifacts | `dist/` committed to git | In `.gitignore` |
| Tests | None | Unit + integration for critical flows |
| CI/CD | None | GitHub Actions (lint, test, build, security) |

---

## Phase 1: Immediate Security Fixes (Do First — No Feature Risk)

### Step 1.1 — Rotate Exposed Credentials
**Action**: The Gmail app password `rqvpesdblrvyhpww` and email `saikowshikr18@gmail.com` are live credentials committed to the repository. They MUST be rotated immediately.
1. Log in to Gmail → Security → App Passwords → Revoke `rqvpesdblrvyhpww`
2. Generate a new App Password
3. Update the actual environment (Render, local machine) with the new value
4. The old value in git history cannot be erased without a full history rewrite — treat the old credential as permanently compromised

### Step 1.2 — Fix API URL
**File**: `apps/web/src/shared/utils/api.js`  
```js
const API_URL = import.meta.env.VITE_API_URL;
if (!API_URL) throw new Error('VITE_API_URL is not set');
```

### Step 1.3 — Remove OTP Console Logs from Backend
**File**: `backend/server.js:324, 679`  
Remove all `console.log('[SMTP DEBUG OTP]')` lines.

### Step 1.4 — Remove Client-Side OTP Simulation
**File**: `AuthView.jsx`  
Remove all `simCode` generation, all `setSimulatedEmailOTPCode`/`setSimulatedPhoneOTPCode`, all console.log of codes, and all `if (code === simulatedPhoneOTPCode)` bypass branches. The server is the only authority on OTP verification.

### Step 1.5 — Fix Google Login
**File**: `AuthView.jsx:248-260`  
Replace fake email generation with a warning that Google OAuth requires a real Google Identity provider integration (Firebase Auth or Supabase Google provider). For now, remove the fake email bypass.

### Step 1.6 — Remove Faculty Panel from Production
**File**: `App.jsx:211-218`  
Gate `FacultyDemoControl` behind a feature flag:
```jsx
{import.meta.env.VITE_DEMO_MODE === 'true' && (
  <FacultyDemoControl ... />
)}
```

### Step 1.7 — Secure JWT Secret
**File**: `backend/server.js:37`  
```js
const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) throw new Error('JWT_SECRET environment variable is required');
```
Remove the fallback string entirely.

---

## Phase 2: Backend Refactor

### Step 2.1 — Migrate to Express
**Files to create**:
- `backend/src/app.js` — Express app, middleware registration
- `backend/src/server.js` — HTTP listen only
- Replace native `http.createServer` router with `express.Router()`
- Add `helmet()`, `cors({ origin: process.env.ALLOWED_ORIGINS?.split(',') })`
- Add `express.json()` body parser (remove manual body accumulation)
- Use `jsonwebtoken` package instead of custom JWT

### Step 2.2 — Upgrade OTP Security
- Change from 4-digit to 6-digit OTPs
- Add per-email/phone rate limiting (max 3 OTP requests per 15 minutes)
- Add per-OTP attempt limiting (max 5 attempts before invalidation)

### Step 2.3 — Migrate Database to Supabase
The schema.sql is already complete. Steps:
1. Create Supabase project
2. Run `database/schema.sql` via Supabase SQL editor
3. Replace `readDB()`/`writeDB()` calls with Supabase client queries
4. Use `@supabase/supabase-js` on the backend (server-side with service role key)
5. The service role key stays server-side ONLY — never exposed to frontend

### Step 2.4 — Extract Services
- `backend/src/services/email.service.js` — wrap nodemailer
- `backend/src/services/otp.service.js` — OTP generation, storage, verification
- `backend/src/services/jwt.service.js` — sign/verify using jsonwebtoken

### Step 2.5 — Cleanup Unused Dependencies
**File**: `package.json` (root)  
Remove `cors`, `express`, `helmet`, `jsonwebtoken` from the old package.json — these were never used. Add them fresh to `backend/package.json` under the new Express structure.

---

## Phase 3: Frontend Refactor

### Step 3.1 — Extract Shared OTP Component
**New file**: `apps/web/src/shared/components/OtpInput.jsx`  
Single component accepting `length`, `value[]`, `onChange`, `onComplete` props.  
Used by: LoginPanel, RegisterPanel, ForgotPasswordPanel.

### Step 3.2 — Extract Shared Language Selector
**New file**: `apps/web/src/shared/components/LanguageSelector.jsx`  
Accepts `value`, `onChange` props.  
Used by: AuthView, DashboardView.

### Step 3.3 — Extract Shared Speech Synthesis Hook
**New file**: `apps/web/src/shared/hooks/useSpeechSynthesis.js`  
Exports `speak(text, lang)`.  
Used by: SignToTextView, TextToSignView, MobileView.

### Step 3.4 — Split DashboardView.jsx
**Current**: `DashboardView.jsx` — 2786 lines, 7 sub-views, all state  
**Target**: `DashboardView.jsx` becomes layout only (~100 lines):

| New File | Lines Est. | Extracted From |
|----------|-----------|----------------|
| `views/HomeView.jsx` | ~100 | dash-home section |
| `views/SignToTextView.jsx` | ~300 | dash-sign-to-text + camera logic |
| `views/TextToSignView.jsx` | ~200 | dash-text-to-sign + queue logic |
| `views/HistoryView.jsx` | ~100 | dash-history section |
| `views/LearningView.jsx` | ~150 | dash-learning + quiz + badges |
| `views/SettingsView.jsx` | ~150 | dash-settings section |
| `views/SOSView.jsx` | ~300 | dash-sos + GPS + radar + contacts |
| `hooks/useCamera.js` | ~100 | camera start/stop/stream management |
| `hooks/useGestureClassifier.js` | ~200 | TF.js training + classifier + history buffer |
| `utils/syntheticHands.js` | ~60 | generateSyntheticHand function |
| `utils/handSkeleton.js` | ~100 | drawTrackedHandSkeletonOverlay etc. |

### Step 3.5 — Fix Contacts State Duplication
**Action**: Load contacts from localStorage/API once in `App.jsx` or a `useContacts()` hook. Pass down or provide via context. Remove the hardcoded default contacts from both `DashboardView` and `MobileView`.

### Step 3.6 — Fix TF.js Model Caching
**File**: `useGestureClassifier.js`  
```js
const MODEL_STORAGE_KEY = 'indexeddb://signvision-gesture-model';

const tryLoadSaved = async () => {
  try {
    const model = await tf.loadLayersModel(MODEL_STORAGE_KEY);
    return model;
  } catch {
    return null;
  }
};

const trainAndSave = async () => {
  const model = await trainModel();
  await model.save(MODEL_STORAGE_KEY);
  return model;
};
```

### Step 3.7 — Add Error Boundary
**New file**: `apps/web/src/shared/components/ErrorBoundary.jsx`  
Wrap each view with it:
```jsx
<ErrorBoundary fallback={<ErrorFallback />}>
  <SignToTextView />
</ErrorBoundary>
```

### Step 3.8 — Add Loading States
Replace all `alert()` calls with notification system. Add loading spinners to:
- Login form submit
- OTP send/verify
- Registration complete
- Settings save
- Translation fetch

### Step 3.9 — Lazy Load Views
**File**: `App.jsx` and `DashboardView.jsx`  
Use `React.lazy()` + `Suspense` for:
- `MobileView` (Three.js + heavy assets)
- `SignToTextView` (TF.js classifier)
- `AvatarCanvas` (Three.js + GLB)

---

## File Deletions

| File/Directory | Reason |
|---------------|--------|
| `scratch/` (entire directory) | Development debug scripts, 30+ files |
| `frontend/dist/` | Build artifact, should not be tracked |
| `assets/` (root-level) | Duplicate of `frontend/public/assets/` |
| `backend/bcrypt.js` | Unused file |
| `yarn.js` | Unknown/unused |
| All `*.png` at project root | Screenshot artifacts |
| `backend/__pycache__/` | Python build cache |
| `database/db.json` | Replaced by Supabase |

---

## File Moves

| From | To | Reason |
|------|----|--------|
| `frontend/src/translations.js` | `apps/web/src/shared/utils/translations.js` | Proper location |
| `backend/ai_service.py` | `docs/ai_service_reference.py` (or a separate `python/` dir) | Document as future integration, not active code |
| `database/schema.sql` | `database/migrations/001_initial_schema.sql` | Proper migration naming |

---

## Dependency Changes

### Remove (Root `package.json`)
- `cors` — was listed but never used
- `express` — was listed but never used  
- `helmet` — was listed but never used
- `jsonwebtoken` — was listed but never used

### Add (Backend)
- `express` — web framework
- `helmet` — security headers
- `cors` — CORS with origin whitelist
- `jsonwebtoken` — JWT (replaces custom implementation)
- `zod` — input validation
- `express-rate-limit` — per-route rate limiting
- `@supabase/supabase-js` — database client

### Add (Frontend)
- No new UI dependencies needed
- Consider `vite-plugin-compression` for gzip/brotli build output

---

## Breaking Change Analysis

| Change | Breaking? | Migration |
|--------|-----------|-----------|
| API URL from env var | Yes (needs `.env` set) | Add `VITE_API_URL` to all environments |
| Remove OTP client bypass | No behavior change for real users | Users who relied on offline mode need SMTP configured |
| Google Login removal/fix | Yes | Must implement real Google OAuth or disable button |
| 6-digit OTP | Yes | Update all UI OTP input lengths from 4 to 6 |
| Database migration | Yes | Run schema.sql on Supabase, migrate db.json data |
| JWT_SECRET required | Yes | Must set env var before server starts |
| Faculty panel gated | No user impact | Needs `VITE_DEMO_MODE=true` in demo env |

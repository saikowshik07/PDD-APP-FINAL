# SignVision AI — Project Audit
**Date:** 2026-06-16  
**Auditor:** Principal Engineer Review  
**Scope:** Full repository — frontend, backend, database, deployment configs

---

## Architecture Analysis

### Current Architecture

```
PDD/
├── frontend/              # React 19 + Vite SPA
│   ├── src/
│   │   ├── App.jsx        # Root router + API helper + global state
│   │   ├── translations.js
│   │   └── components/
│   │       ├── LandingView.jsx        (~100 lines)
│   │       ├── AuthView.jsx           (~715 lines)
│   │       ├── DashboardView.jsx      (2786 lines — monolith)
│   │       ├── MobileView.jsx         (~553 lines)
│   │       ├── AvatarCanvas.jsx       (~711 lines)
│   │       └── FacultyDemoControl.jsx (~178 lines)
│   └── public/assets/     # male.glb, female.glb, icons
│
├── backend/
│   ├── server.js          # Custom native Node.js HTTP server (~883 lines)
│   ├── ai_service.py      # Standalone Python MediaPipe+Keras (DISCONNECTED)
│   └── bcrypt.js          # Unused file
│
├── database/
│   ├── schema.sql         # PostgreSQL/Supabase schema (NOT USED by server)
│   └── db.json            # Flat-file JSON database (ACTUALLY USED)
│
├── scratch/               # 30+ debug/patch Python scripts
├── assets/                # Duplicate GLB + icon files
├── .env                   # REAL CREDENTIALS COMMITTED
├── render.yaml            # REAL CREDENTIALS COMMITTED
└── [40+ screenshot .png files at root level]
```

### Frontend Architecture

- **Framework**: React 19 with Vite 8
- **Routing**: Custom hash-based (`window.location.hash`) — no React Router
- **State**: All state lifted to `App.jsx` (prop-drilling through 4+ levels)
- **Styling**: Global CSS (`App.css`, `index.css`) with inline styles
- **3D Engine**: Three.js loaded via CDN (not npm package)
- **AI/ML**: TensorFlow.js loaded via CDN; MediaPipe loaded via CDN
- **API Layer**: Single `makeAPIRequest()` helper in `App.jsx` with hardcoded `http://localhost:5000`
- **Auth**: JWT token in `localStorage`

**Critical Architecture Flaw**: `DashboardView.jsx` is 2786 lines implementing 7 sub-views, gesture recognition, camera management, GPS tracking, SOS, contacts CRUD, quiz engine, learning, settings, and 3D avatar control in a single component.

### Mobile Architecture

There is **no actual mobile application**. `MobileView.jsx` is a **browser-based phone simulator** (CSS-styled iPhone/Android shell) running inside the web SPA. This is a demo/presentation tool, not a real React Native or mobile app.

### Backend Architecture

- **Runtime**: Node.js 18+, native `http` module (no Express despite `package.json` listing it)
- **Auth**: Custom HS256 JWT implementation (not using `jsonwebtoken` package)
- **Database**: Flat-file JSON (`database/db.json`) with synchronous `fs.readFileSync`/`fs.writeFileSync`
- **Email**: Nodemailer via SMTP (Gmail)
- **SMS**: Custom Twilio HTTPS integration
- **Rate Limiting**: In-memory Map, 60 req/min per IP (resets on server restart)
- **CORS**: Wildcard `*` on all responses

### Supabase Integration Architecture

There is **no active Supabase integration**. `database/schema.sql` defines a complete PostgreSQL schema with RLS policies, but the backend server uses a flat JSON file (`db.json`) exclusively. Supabase was planned but never wired.

---

## Problems Found

### SECURITY VULNERABILITIES

#### CRITICAL-001 — Real Credentials Committed to Repository
**File**: `.env`, `render.yaml`  
**Details**:
- Gmail account: `saikowshikr18@gmail.com`
- Gmail app password: `rqvpesdblrvyhpww` (live credential)
- These credentials are tracked in git history and visible to anyone with repo access

#### CRITICAL-002 — Google OAuth Bypass (No Token Verification)
**File**: `frontend/src/components/AuthView.jsx:248-260`  
**Details**: `handleGoogleLogin()` generates a random fake email (`google_user_XXXX@gmail.com`) and sends it to `/api/auth/google` with no Google ID token. Any person can call this endpoint with any email and get authenticated as that user. This is not Google OAuth — it is an authentication bypass.

#### CRITICAL-003 — OTP Bypass via Client-Side Simulation
**File**: `frontend/src/components/AuthView.jsx:86-122, 131-166, 192-209`  
**Details**: All OTP flows (phone, email, registration) generate a `simCode` on the client. If the code entered matches `simulatedPhoneOTPCode`/`simulatedEmailOTPCode`, the server call is bypassed entirely or the code is sent directly to complete auth. An attacker can see the OTP in DevTools console (it is logged with `console.log`) and authenticate as any user.

#### CRITICAL-004 — Hardcoded JWT Secret with Weak Fallback
**File**: `backend/server.js:37`  
```js
const JWT_SECRET = process.env.JWT_SECRET || 'signvision-super-secret-jwt-hash-key';
```
The fallback secret is a predictable string that is also committed in `.env`. Anyone who reads the source can forge valid JWT tokens.

#### CRITICAL-005 — Hardcoded API URL
**File**: `frontend/src/App.jsx:11`  
```js
const API_URL = "http://localhost:5000";
```
This is a plain HTTP URL hardcoded in the frontend. In production, requests will fail unless the user is running the backend locally. There is no environment variable for this.

#### CRITICAL-006 — Debug OTP Logged to Console
**File**: `backend/server.js:324, 679`  
```js
console.log(`[SMTP DEBUG OTP] Registration OTP for ${email} is ${otp}`);
```
In production, anyone with server log access (hosting dashboard, log aggregators) can see every OTP in plaintext.

#### HIGH-001 — CORS Wildcard on All Responses
**File**: `backend/server.js:219-225`  
`'Access-Control-Allow-Origin': '*'` allows any domain to make authenticated requests using a user's token if they can trick them into visiting a malicious site.

#### HIGH-002 — 4-Digit OTP (10,000 Combinations)
**File**: `backend/server.js:323, 538, 611, 678`  
All OTPs are 4-digit (`Math.floor(1000 + Math.random() * 9000)`). With no per-OTP attempt limiting, a brute force over 10,000 possibilities can break any OTP in under a minute from the network.

#### HIGH-003 — Missing Authorization on Settings
**File**: `backend/server.js:738-749`  
The settings PUT endpoint only updates `accessibility_settings` but the frontend calls it with `xp_points` and `learning_streak`. These fields are silently ignored by the server, creating inconsistency. However, any authenticated user can submit arbitrary `xp_points` values — there is no server-side validation of the XP amount.

#### HIGH-004 — XP Manipulation Via Faculty Panel
**File**: `frontend/src/App.jsx:138-156`  
`handleUnlockAchievements()` directly calls the API with hardcoded `xp_points: 2450` for any logged-in user. This faculty demo tool grants arbitrary XP to real users if not disabled in production.

#### HIGH-005 — Credentials in render.yaml (Deployment Config)
**File**: `render.yaml:22-34`  
Gmail password and email are hardcoded as plaintext in the Render deployment configuration file. This file is likely committed to version control.

#### MEDIUM-001 — No HTTPS on Backend
The backend server uses `http.createServer()` with no TLS. All auth tokens, OTPs, and user data transmitted in plaintext over the network.

#### MEDIUM-002 — Tokens in localStorage
JWT tokens stored in `localStorage` are accessible to any JavaScript (XSS attack surface). Should use `httpOnly` cookies.

#### MEDIUM-003 — No CSRF Protection
No CSRF tokens or SameSite cookie policy. (Partially mitigated by localStorage-based auth, but still a concern with future cookie migration.)

---

### DEAD CODE

#### DEAD-001 — `backend/bcrypt.js`
**File**: `backend/bcrypt.js`  
An unexplained bcrypt utility file that is never imported anywhere.

#### DEAD-002 — `yarn.js` in Root
**File**: `yarn.js`  
Unknown file at the project root. Not referenced anywhere.

#### DEAD-003 — `backend/ai_service.py`
**File**: `backend/ai_service.py`  
A standalone Python OpenCV+MediaPipe+Keras inference script. Not imported, not called, not connected to the Node.js server. Runs independently via `python ai_service.py`. No integration path exists.

#### DEAD-004 — Unused npm Dependencies
**File**: `package.json` (root)  
Listed as dependencies but never imported in `server.js`:
- `express` — server uses native `http` module
- `cors` — CORS headers are set manually
- `helmet` — no security headers middleware used
- `jsonwebtoken` — JWT is implemented from scratch

#### DEAD-005 — `scratch/` Directory (30+ Files)
**Path**: `scratch/`  
Contains 30+ Python debugging, patching, and validation scripts used during development. These include `patch_server.py`, `search_hardcoded.py`, `inspect_keys.py`, `reality_check_auth.py`, etc. None belong in a production codebase.

#### DEAD-006 — `realCameraMockEnabled` State
**File**: `frontend/src/components/DashboardView.jsx:175`  
State `realCameraMockEnabled` is declared and toggled in UI but never actually used to control behavior.

#### DEAD-007 — `pipelineEngine` State
**File**: `frontend/src/components/DashboardView.jsx:88`  
State `pipelineEngine` (webgl/wasm/cpu) is stored in settings form but never passed to TensorFlow.js to configure the backend engine.

---

### DUPLICATE CODE

#### DUP-001 — Emergency Contacts Hardcoded in Two Places
**Files**: `DashboardView.jsx:106-110`, `MobileView.jsx:40-44`  
Identical default contact data hardcoded independently in both components. No shared source of truth.

#### DUP-002 — Quiz Questions Duplicated
**Files**: `DashboardView.jsx:143-147`, `MobileView.jsx:47-51`  
Identical quiz question array defined independently in both components.

#### DUP-003 — SOS WhatsApp Logic Duplicated
**Files**: `DashboardView.jsx:758-794`, `MobileView.jsx:256-261`  
Both components independently implement WhatsApp SOS dispatch with separate GPS state, message generation, and contact handling. Desktop version generates multilingual messages; mobile version uses a hardcoded English + hardcoded Hyderabad address.

#### DUP-004 — GPS/Radar Canvas Animation Duplicated
**Files**: `DashboardView.jsx:448-543`, `MobileView.jsx:183-237`  
Radar sweep canvas animation logic is independently implemented in both components.

#### DUP-005 — Language Selector Duplicated
**Files**: `AuthView.jsx:329-351`, `DashboardView.jsx:1609-1620`  
The 6-language dropdown is rendered independently with the same options in both views.

#### DUP-006 — `speakSynthesis` Duplicated
**Files**: `DashboardView.jsx:960-968`, `MobileView.jsx:263-268`  
Web Speech API text-to-speech utility is independently implemented in both components.

#### DUP-007 — OTP Simulation Logic Repeated 4 Times
**File**: `AuthView.jsx:86-98, 131-143, 173-187, 268-280`  
The pattern `const simCode = Math.floor(...); setSimulatedEmailOTPCode(simCode); console.log(...)` is duplicated across all 4 OTP flows.

---

### DUPLICATE ASSETS

#### ASSET-001 — GLB Models in 3 Locations
- `assets/male.glb`, `assets/female.glb`
- `frontend/public/assets/male.glb`, `frontend/public/assets/female.glb`
- `frontend/dist/assets/male.glb`, `frontend/dist/assets/female.glb`

#### ASSET-002 — 40+ Screenshot PNG Files at Root
Files like `signvision_ml.png`, `avatar_hello.png`, `tune_hello_1.png` exist in:
- Project root (`/PDD/*.png`)
- `frontend/public/*.png`
- `frontend/dist/*.png`

These are development proof-of-concept screenshots — they do not belong in production.

#### ASSET-003 — `frontend/dist/` Committed to Git
The Vite build output (`frontend/dist/`) is committed. Build artifacts should be in `.gitignore`.

---

### PERFORMANCE BOTTLENECKS

#### PERF-001 — TensorFlow.js Model Trained on Every Page Load
**File**: `DashboardView.jsx:197-288`  
On every `DashboardView` mount, the application trains a 3-layer dense neural network on 1,500 synthetic samples for 60 epochs. This:
- Blocks the main thread during training
- Runs identically every time (no caching, no persistence via `tf.io.browserLocalStorage`)
- Produces the same weights every time (deterministic synthetic data)

#### PERF-002 — Synchronous File I/O on Every Request
**File**: `backend/server.js:183-196`  
`readDB()` and `writeDB()` use synchronous `fs.readFileSync`/`fs.writeFileSync`. Under concurrent requests, this blocks the Node.js event loop.

#### PERF-003 — Full DB File Read on Every Request
Every API request reads the entire `db.json` file from disk. With thousands of users, this becomes a bottleneck.

#### PERF-004 — No Code Splitting
The frontend is a single bundle (`index-D9broHlD.js`). All 7 dashboard views, the avatar engine, gesture recognition, and SOS logic are loaded upfront, even for unauthenticated landing page visitors.

#### PERF-005 — Three.js + TensorFlow.js + MediaPipe Loaded via CDN
All three heavyweight libraries are loaded via CDN `<script>` tags in `index.html`. No defer/async strategy. They block rendering.

#### PERF-006 — Animation Loops Not Cleaned Up on View Switch
`animationFrameIdRef`, `radarFrameIdRef`, `gpsWatchIdRef` — while cleanup functions exist, the tab-switch logic in `useEffect` deps is fragile. GPS watching starts on SOS tab and `stopGPSWatching()` may not fire on all navigation paths.

---

### NAMING AND STRUCTURE INCONSISTENCIES

#### NAMING-001 — Mixed Database Field Naming
- Backend creates users with `created_date` (snake_case)
- SQL schema uses `created_at` (snake_case with `_at` suffix)
- Some fields use camelCase in API responses

#### NAMING-002 — `ultraDemoMode` Prop Threading
`ultraDemoMode` is passed to `DashboardView` and `MobileView` but has no effect on their behavior beyond the `FacultyDemoControl` display label.

#### STRUCT-001 — No Feature-Based Organization
All 6 views are flat in `src/components/`. No feature folders, no shared utilities directory, no hooks directory.

---

### MISSING FUNCTIONALITY

#### MISS-001 — No Loading States
No loading spinners or skeleton screens on:
- Login/register form submissions
- OTP sending
- Translation history fetch
- Settings save
- Contact CRUD operations

#### MISS-002 — No Error Boundaries
Any React render error in any component will crash the entire SPA with a blank screen.

#### MISS-003 — No Token Refresh
JWT tokens are issued with a 7-day expiry. There is no refresh token mechanism. After expiry, the user is silently logged out.

#### MISS-004 — No Input Validation on Phone Numbers
`AuthView.jsx:79-101` accepts any string as a phone number with no format validation.

#### MISS-005 — No Pagination on History/SOS Logs
`backendHistory` and `sosHistoryList` grow unbounded in localStorage and render all items without virtualization.

---

## Risk Assessment

### CRITICAL
| ID | Issue | Impact |
|----|-------|--------|
| CRITICAL-001 | Real SMTP credentials committed to git | Credential theft, email abuse |
| CRITICAL-002 | Google OAuth bypass — fake email login | Account impersonation of any user |
| CRITICAL-003 | OTP bypass via console simulation code | Full auth bypass |
| CRITICAL-004 | Weak hardcoded JWT secret | Token forgery |
| CRITICAL-005 | API URL hardcoded to localhost | App broken in production |
| CRITICAL-006 | OTP logged to server console | OTP interception via logs |

### HIGH
| ID | Issue | Impact |
|----|-------|--------|
| HIGH-001 | CORS wildcard | Cross-origin request abuse |
| HIGH-002 | 4-digit OTP | Brute-force in < 60 seconds |
| HIGH-003 | Missing XP server-side validation | Gamification abuse |
| HIGH-004 | Faculty demo panel in production | Unauthorized privilege escalation |
| HIGH-005 | Credentials in render.yaml | Same as CRITICAL-001 |
| PERF-001 | TF.js model training on every load | 5-10 second UI freeze per session |
| PERF-002 | Synchronous file I/O | Event loop blocking |
| DUP-003 | SOS logic duplicated with divergent behavior | Emergency feature unreliable on mobile |
| DEAD-003 | Python AI service disconnected | Core feature (real ML) is missing |
| DEAD-004 | Dead npm packages | Security surface area |

### MEDIUM
| ID | Issue | Impact |
|----|-------|--------|
| MEDIUM-001 | No HTTPS on backend | Credential interception |
| MEDIUM-002 | Tokens in localStorage | XSS token theft |
| PERF-004 | No code splitting | Slow initial load |
| MISS-001 | No loading states | Poor UX, silent failures |
| MISS-002 | No error boundaries | Single crash = full app down |
| DUP-001/002 | Contacts and quiz duplicated | State sync bugs |
| DEAD-005 | scratch/ directory | Code smell, accidental exposure |
| ASSET-003 | dist/ in git | CI/CD drift |

### LOW
| ID | Issue | Impact |
|----|-------|--------|
| ASSET-001/002 | Duplicate/stale assets | Repository bloat |
| DEAD-001/002 | Dead files (bcrypt.js, yarn.js) | Confusion |
| NAMING-001 | Field naming inconsistency | Integration bugs |
| MISS-005 | No pagination | Memory leak with large history |

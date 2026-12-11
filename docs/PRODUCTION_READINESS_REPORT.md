# SignVision AI — Production Readiness Report

**Date**: 2026-06-16  
**Auditor**: Principal Software Architect Review  
**Scope**: Full-stack web application for sign language translation  
**Target Scale**: 100,000+ concurrent users

---

## Scoring Summary

| Domain | Score | Status |
|--------|-------|--------|
| Architecture | 4/10 | Not ready |
| Security | 2/10 | BLOCKED — exploitable today |
| Scalability | 2/10 | Not ready |
| Performance | 3/10 | Not ready |
| Maintainability | 3/10 | Not ready |
| Testing | 1/10 | Not ready |
| DevOps | 2/10 | Not ready |
| **Overall** | **2.4/10** | **DO NOT DEPLOY** |

---

## Domain Assessments

### 1. Architecture — 4/10

**What exists:**
- Clean separation between frontend (Vite/React 19) and backend (Node.js)
- Feature-rich SPA with hash-based routing
- Working OTP flows (email + phone), gesture recognition, SOS, avatar animation

**What is broken:**
- `DashboardView.jsx` is 2786 lines — a single God component with no module boundaries
- `MobileView.jsx` duplicates business logic from `DashboardView.jsx` (contacts, quiz, GPS, SOS)
- Native `http.createServer()` used instead of Express, despite Express being in `package.json`
- Python `ai_service.py` is completely disconnected — cannot be called by the Node.js server
- Supabase schema exists but the app uses a flat JSON file
- No API versioning (all routes are unversioned `/api/...`)
- `MobileView` is a browser simulator, not a real mobile app — misleading to stakeholders

**Verdict**: The core feature set is there. The architecture requires the Phase 3 refactor before any scaling work.

---

### 2. Security — 2/10 (BLOCKING)

**6 CRITICAL vulnerabilities present:**

| ID | Issue | Exploitable Now |
|----|-------|----------------|
| SEC-CRIT-001 | Real Gmail password committed to version control | YES |
| SEC-CRIT-002 | Google login creates account with random email (no real OAuth) | YES |
| SEC-CRIT-003 | OTP bypass via client-side simulation (4 places in AuthView.jsx) | YES |
| SEC-CRIT-004 | JWT_SECRET has hardcoded fallback known to anyone reading the code | YES |
| SEC-CRIT-005 | API URL hardcoded to `http://localhost:5000` — tokens sent over HTTP | YES |
| SEC-CRIT-006 | OTP values printed to server console / logs | YES |

**What the application cannot have in production:**
1. An authentication system where the client generates its own OTP
2. A "Google login" that creates users with randomly generated email addresses
3. A JWT secret that falls back to a hardcoded string in source control

**Verdict**: The authentication system as currently implemented is not secure and cannot be deployed to production. All 6 CRITICAL items must be resolved before any public access.

---

### 3. Scalability — 2/10

**Blocking issues:**
- `fs.readFileSync` on every request serializes ALL concurrent requests through file I/O
- In-memory rate limit store (`rateLimitStore` Map) is not shared across Node.js processes
- Single-process Node.js with no clustering — cannot horizontally scale
- Flat JSON database grows without bound and has no indexing

**What would happen at 100,000 users:**
- `db.json` would be tens of MB — every request reads the full file
- Rate limiter resets if the process restarts (allowing attackers to reset limits by crashing the server)
- No connection pooling, no caching layer, no read replicas

**Required for scale:**
1. Migrate to Supabase (PostgreSQL with connection pooling via PgBouncer)
2. Migrate to Express with Redis-backed rate limiting (`express-rate-limit` + `ioredis`)
3. Implement Node.js cluster mode or deploy multiple instances behind a load balancer
4. Add response caching for static data (gesture definitions, supported languages)

---

### 4. Performance — 3/10

**Critical path issues:**

| Issue | Impact | Fix |
|-------|--------|-----|
| TF.js trains a neural net on every page load | 5–10s UI freeze | Cache in IndexedDB (PERF-WEB-001) |
| No code splitting | All dashboard code loads for unauthenticated visitors | React.lazy + Suspense (PERF-WEB-002) |
| CDN scripts without `defer` | Render-blocking | Add `defer` attribute (PERF-WEB-003) |
| Synchronous file I/O | All requests queue behind each other | Migrate to Supabase (PERF-BACK-001) |
| RAF loops never paused on background tabs | Wastes CPU/battery | Visibility API hook (PERF-WEB-005) |

**Time to Interactive estimate (current):**
- Landing page: 4–6 seconds (CDN scripts blocking render)
- Dashboard first load: 10–15 seconds (TF.js training)
- Dashboard repeat load: 10–15 seconds (training runs again every time)

**Time to Interactive target (post-fix):**
- Landing page: < 1.5s
- Dashboard first load: < 3s
- Dashboard repeat load: < 1s (model cached)

---

### 5. Maintainability — 3/10

**Issues:**
- 2786-line `DashboardView.jsx` — too large to reason about, test, or review safely
- Zero test coverage
- No shared hooks — GPS logic, speech synthesis, and contact management are duplicated between `DashboardView` and `MobileView`
- 4 dead npm packages (`express`, `cors`, `helmet`, `jsonwebtoken`) listed as dependencies but never imported
- Inconsistent naming: camelCase files vs PascalCase components in the same directory
- No TypeScript — no compile-time safety for props, API responses, or state
- No ESLint configuration

**What maintainability means at 100,000 users:**
A production incident at 3am requires a developer to open `DashboardView.jsx`, locate the SOS flow in 2786 lines, make a change, and deploy — without breaking the other 6 subviews in the same file. This is not feasible in the current structure.

**Required:**
1. Split `DashboardView.jsx` into feature-based components (per `docs/REFACTOR_PLAN.md`)
2. Extract shared hooks: `useGPS`, `useSpeechSynthesis`, `useContacts`, `useGestureClassifier`
3. Remove dead dependencies
4. Add ESLint with React rules

---

### 6. Testing — 1/10

**Current state:** Zero tests. No unit tests, no integration tests, no E2E tests.

**Risk:** The OTP bypass (`SEC-CRIT-003`) would be caught immediately by a basic auth test. The fact that it survived to this point is direct evidence that no testing infrastructure exists.

**Required (from `docs/TESTING_STRATEGY.md`):**
- Auth flow tests (OTP, JWT) — target 90% coverage
- Contacts CRUD integration tests
- FacultyDemoControl gate test
- E2E: full registration, SOS, navigation
- CI gate: all tests must pass before merge

---

### 7. DevOps — 2/10

**What exists:**
- `render.yaml` — Render deployment config (but contains credentials inline)
- No Docker setup
- No CI/CD pipeline

**What was created in this audit:**
- `Dockerfile` — Multi-stage build (frontend build → production image with non-root user)
- `docker-compose.yml` — Local development with optional Nginx profile
- `.github/workflows/ci.yml` — Tests, build, npm audit, Gitleaks secret scanning, ESLint
- `.github/workflows/deploy.yml` — Staged deploy (staging first, production on manual trigger)
- `docs/DEPLOYMENT.md` — Full deployment runbook

**Remaining gaps:**
- No monitoring/alerting (Sentry DSN is in `.env.example` but not wired)
- No structured logging (`console.log` used throughout)
- No database backup strategy (`db.json` is not backed up on Render by default)
- No staging environment currently configured

---

## Go/No-Go Decision

**The application is NOT production-ready.**

The 6 CRITICAL security findings are individually sufficient to block deployment. Together they represent an authentication system that does not actually authenticate users.

---

## Remediation Roadmap

### Week 1 — Security (CRITICAL, unblock deployment)

| Task | Owner | File | Effort |
|------|-------|------|--------|
| Rotate Gmail App Password (revoke `rqvpesdblrvyhpww`) | Devops | External | 5min |
| Add `.env` to `.gitignore` | Dev | `.gitignore` | 5min |
| Remove credential values from `render.yaml` | Devops | `render.yaml` | 15min |
| Make `JWT_SECRET` required (fail on missing) | Dev | `backend/server.js:37` | 15min |
| Fix `VITE_API_URL` to use env var | Dev | `frontend/src/App.jsx:11` | 15min |
| Remove OTP `console.log` from server | Dev | `backend/server.js:324,679` | 5min |
| Remove all client-side OTP simulation branches | Dev | `AuthView.jsx:86-280` | 2hr |
| Remove fake Google login or implement real OAuth | Dev | `AuthView.jsx:248-260` | 4hr |
| Gate FacultyDemoControl behind `VITE_DEMO_MODE` | Dev | `FacultyDemoControl.jsx` | 1hr |

### Week 2 — Architecture (Phase 3 Refactor)

Per `docs/REFACTOR_PLAN.md`:
- Migrate `http.createServer()` to Express
- Split `DashboardView.jsx` into feature modules
- Extract shared hooks (`useGPS`, `useSpeechSynthesis`, `useContacts`)
- Fix async file I/O (`fs.readFileSync` → `fs.promises`)
- Add Zod input validation on all endpoints

### Week 3 — Testing

Per `docs/TESTING_STRATEGY.md`:
- Set up Vitest (backend + frontend)
- Write auth flow tests (OTP, JWT, login, register)
- Write contacts CRUD integration tests
- Set up Playwright for E2E
- Wire test gate in GitHub Actions CI

### Week 4 — Performance

Per `docs/PERFORMANCE_REPORT.md`:
- Implement TF.js model IndexedDB caching
- Add `React.lazy` + `Suspense` for route-level code splitting
- Add `defer` to CDN script tags
- Fix animation loop pause on tab hidden

### Month 2 — Scale

- Migrate from JSON flat file to Supabase (per `docs/SUPABASE_SECURITY_AUDIT.md`)
- Apply all missing RLS policies
- Add Redis-backed rate limiting
- Implement monitoring with Sentry
- Add structured logging (replace `console.log`)

---

## What Works Well (Preserve These)

| Feature | Status |
|---------|--------|
| bcrypt password hashing (10 rounds) | Correct |
| OTP expiry (5 minutes) | Correct |
| Email enumeration protection | Correct |
| Three.js GLB avatar with sign language bone animations | Working |
| Multi-language support (6 languages) | Working |
| WhatsApp SOS deep link with GPS coordinates | Working |
| Nominatim reverse geocoding | Working |
| TF.js gesture classifier architecture | Correct (caching needed) |
| MediaPipe hand landmark detection | Working |
| Registration token flow (10-minute window) | Correct |

---

## Documents Created in This Audit

| Document | Purpose |
|----------|---------|
| `docs/PROJECT_AUDIT.md` | Full codebase audit — 27 findings |
| `docs/ARCHITECTURE.md` | Target architecture with 7 ADRs |
| `docs/REFACTOR_PLAN.md` | Step-by-step refactor plan |
| `docs/SUPABASE_SECURITY_AUDIT.md` | Schema review, RLS gaps, migration guide |
| `.env.example` | Safe environment variable template |
| `docs/ENVIRONMENT_SETUP.md` | Per-environment configuration guide |
| `docs/SECURITY_REVIEW.md` | 6 critical + 9 additional findings with fixes |
| `docs/PERFORMANCE_REPORT.md` | 11 performance issues with targeted fixes |
| `docs/TESTING_STRATEGY.md` | Testing approach, test examples, coverage targets |
| `Dockerfile` | Multi-stage production Docker image |
| `docker-compose.yml` | Local + self-hosted deployment |
| `.github/workflows/ci.yml` | CI pipeline (tests, audit, lint, secret scan) |
| `.github/workflows/deploy.yml` | Staged deployment to Render |
| `docs/DEPLOYMENT.md` | Full deployment runbook |
| `docs/PRODUCTION_READINESS_REPORT.md` | This document |

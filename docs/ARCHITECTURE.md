# SignVision AI — Target Production Architecture

## Design Principles

1. **Preserve all existing business logic** — gesture recognition, SOS, translations, avatar, learning
2. **Monolith decomposition** — split the 2786-line DashboardView into focused feature modules
3. **Single source of truth** — eliminate duplicate state and duplicated components
4. **Environment-driven configuration** — no hardcoded URLs or secrets
5. **Security by default** — auth, input validation, CORS, HTTPS
6. **Scalable backend** — replace flat-file JSON with a real database

---

## Recommended Structure

```
signvision-ai/
│
├── apps/
│   └── web/                          # React 19 + Vite SPA
│       ├── public/
│       │   ├── assets/
│       │   │   ├── male.glb
│       │   │   └── female.glb
│       │   ├── favicon.svg
│       │   ├── icons.svg
│       │   └── manifest.json
│       ├── src/
│       │   ├── main.jsx
│       │   ├── App.jsx               # Root router only
│       │   │
│       │   ├── config/
│       │   │   └── env.js            # Validated env vars
│       │   │
│       │   ├── features/
│       │   │   ├── auth/
│       │   │   │   ├── AuthView.jsx
│       │   │   │   ├── hooks/
│       │   │   │   │   └── useAuth.js
│       │   │   │   └── components/
│       │   │   │       ├── LoginPanel.jsx
│       │   │   │       ├── RegisterPanel.jsx
│       │   │   │       ├── OtpPanel.jsx
│       │   │   │       └── ForgotPasswordPanel.jsx
│       │   │   │
│       │   │   ├── dashboard/
│       │   │   │   ├── DashboardView.jsx   # Layout + sidebar only
│       │   │   │   └── views/
│       │   │   │       ├── HomeView.jsx
│       │   │   │       ├── SignToTextView.jsx
│       │   │   │       ├── TextToSignView.jsx
│       │   │   │       ├── HistoryView.jsx
│       │   │   │       ├── LearningView.jsx
│       │   │   │       ├── SettingsView.jsx
│       │   │   │       └── SOSView.jsx
│       │   │   │
│       │   │   ├── sign-detection/
│       │   │   │   ├── hooks/
│       │   │   │   │   ├── useCamera.js
│       │   │   │   │   └── useGestureClassifier.js
│       │   │   │   └── utils/
│       │   │   │       ├── handSkeleton.js
│       │   │   │       ├── gestureModel.js
│       │   │   │       └── syntheticHands.js
│       │   │   │
│       │   │   ├── avatar/
│       │   │   │   ├── AvatarCanvas.jsx
│       │   │   │   └── glbPresets.js
│       │   │   │
│       │   │   ├── sos/
│       │   │   │   ├── hooks/
│       │   │   │   │   └── useGPS.js
│       │   │   │   └── utils/
│       │   │   │       └── whatsappMessage.js
│       │   │   │
│       │   │   ├── learning/
│       │   │   │   ├── QuizPanel.jsx
│       │   │   │   └── BadgesPanel.jsx
│       │   │   │
│       │   │   └── mobile-demo/
│       │   │       └── MobileView.jsx
│       │   │
│       │   ├── shared/
│       │   │   ├── components/
│       │   │   │   ├── OtpInput.jsx          # Single shared OTP digit input
│       │   │   │   ├── LanguageSelector.jsx   # Single shared language dropdown
│       │   │   │   ├── LoadingSpinner.jsx
│       │   │   │   ├── ErrorBoundary.jsx
│       │   │   │   └── NotificationFeed.jsx
│       │   │   │
│       │   │   ├── hooks/
│       │   │   │   ├── useSpeechSynthesis.js  # Shared TTS
│       │   │   │   └── useNotifications.js
│       │   │   │
│       │   │   └── utils/
│       │   │       ├── api.js                 # makeAPIRequest + base URL from env
│       │   │       └── translations.js
│       │   │
│       │   └── styles/
│       │       ├── base.css
│       │       ├── components.css
│       │       └── animations.css
│       │
│       ├── vite.config.js
│       ├── .env.example
│       └── package.json
│
├── backend/
│   ├── src/
│   │   ├── server.js             # Entry point (start listening)
│   │   ├── app.js                # Express app setup (middleware, routes)
│   │   │
│   │   ├── config/
│   │   │   └── env.js            # Validated process.env
│   │   │
│   │   ├── routes/
│   │   │   ├── auth.routes.js
│   │   │   ├── users.routes.js
│   │   │   ├── contacts.routes.js
│   │   │   ├── translations.routes.js
│   │   │   ├── learning.routes.js
│   │   │   └── emergency.routes.js
│   │   │
│   │   ├── controllers/
│   │   │   ├── auth.controller.js
│   │   │   ├── users.controller.js
│   │   │   ├── contacts.controller.js
│   │   │   ├── translations.controller.js
│   │   │   └── emergency.controller.js
│   │   │
│   │   ├── middleware/
│   │   │   ├── auth.middleware.js    # JWT verification
│   │   │   ├── rateLimit.middleware.js
│   │   │   └── validate.middleware.js
│   │   │
│   │   ├── services/
│   │   │   ├── email.service.js      # Nodemailer
│   │   │   ├── sms.service.js        # Twilio
│   │   │   ├── otp.service.js        # OTP generation & store
│   │   │   └── jwt.service.js        # jsonwebtoken wrapper
│   │   │
│   │   └── db/
│   │       ├── client.js             # Supabase/PostgreSQL client
│   │       └── queries/              # SQL query functions
│   │
│   ├── .env.example
│   └── package.json
│
├── database/
│   ├── schema.sql                # Canonical schema
│   ├── migrations/               # Numbered migration files
│   └── seeds/                    # Optional development seed data
│
├── docs/
│   ├── PROJECT_AUDIT.md
│   ├── ARCHITECTURE.md           (this file)
│   ├── REFACTOR_PLAN.md
│   ├── SUPABASE_SECURITY_AUDIT.md
│   ├── ENVIRONMENT_SETUP.md
│   ├── SECURITY_REVIEW.md
│   ├── PERFORMANCE_REPORT.md
│   ├── TESTING_STRATEGY.md
│   ├── DEPLOYMENT.md
│   └── PRODUCTION_READINESS_REPORT.md
│
├── .github/
│   └── workflows/
│       ├── lint.yml
│       ├── test.yml
│       ├── build.yml
│       └── security.yml
│
├── .env.example
├── .gitignore
├── docker-compose.yml
└── README.md
```

---

## Architecture Decisions

### ADR-001: Keep React 19 + Vite (no framework migration)
**Decision**: Retain the existing React + Vite stack.  
**Rationale**: All business logic and UI is built on it. Migration to Next.js would add 2+ weeks of work with no immediate user-facing benefit. SSR is not required since the app is fully authenticated.

### ADR-002: Replace flat-file db.json with Supabase
**Decision**: Migrate from `database/db.json` (sync file I/O) to Supabase (PostgreSQL with RLS).  
**Rationale**: The `database/schema.sql` already defines the complete Supabase schema with RLS policies — the intent was always Supabase. The JSON file was a development shortcut. Supabase eliminates concurrency bugs, adds proper auth, and scales beyond a single server.

### ADR-003: Migrate backend to Express
**Decision**: Refactor `backend/server.js` from native `http` to Express.  
**Rationale**: `express`, `helmet`, `cors`, and `jsonwebtoken` are already listed in `package.json` but unused. Express adds middleware composability, makes routing declarative, and integrates cleanly with existing npm packages.

### ADR-004: Feature-based frontend organization
**Decision**: Split `DashboardView.jsx` (2786 lines) into feature folders.  
**Rationale**: A single 2786-line component is not maintainable. Each dashboard view (SignToText, TextToSign, SOS, History, Learning, Settings) becomes its own component with its own hooks. State is co-located, not centralized.

### ADR-005: Shared components for OTP and language selector
**Decision**: Extract `OtpInput`, `LanguageSelector`, and `speakSynthesis` into shared components/hooks.  
**Rationale**: These are currently duplicated 3-4 times each. A single source eliminates the risk of divergent behavior.

### ADR-006: Persist TF.js model in browserLocalStorage
**Decision**: Train gesture model once, persist to `localStorage`, load on subsequent visits.  
**Rationale**: Training 60 epochs on every page load causes a 5-10 second freeze. `tf.io.browserLocalStorage` allows saving/loading the trained model weights.

### ADR-007: Move MobileView to its own route
**Decision**: Keep MobileView as a web-based mobile simulator (it is a demo/presentation tool, not a native app), but load it lazily.  
**Rationale**: There is no React Native app. This is a browser demo. Lazy loading prevents loading Three.js + avatar assets until the user navigates to this view.

---

## API Contract (Target)

### Auth
```
POST /api/auth/register/send-otp     { email }
POST /api/auth/register/verify-otp   { email, otp }
POST /api/auth/register/complete      { name, email, password, user_type, registerToken }
POST /api/auth/login                  { email, password }
POST /api/auth/email-otp/send         { email }
POST /api/auth/email-otp/verify       { email, otp }
POST /api/auth/phone/send-otp         { phone }
POST /api/auth/phone/verify-otp       { phone, otp }
POST /api/auth/forgot-password        { email }
POST /api/auth/reset-password         { email, otp, newPassword }
```

### Users (requires auth)
```
GET  /api/users/profile
PUT  /api/users/settings              { name?, user_type?, accessibility_settings? }
```

### Contacts (requires auth)
```
GET    /api/contacts
POST   /api/contacts                  { name, phone, category, priority }
PUT    /api/contacts/:id              { name?, phone?, category?, priority? }
DELETE /api/contacts/:id
```

### Translations (requires auth)
```
POST /api/translations                { source_type, source_content, translated_content, confidence }
GET  /api/translations/history
POST /api/translations/translate      { text, targetLang }  [public]
```

### Learning (requires auth)
```
POST /api/learning/progress           { category, lesson_name, xp_earned, accuracy_score }
```

### Emergency (requires auth)
```
POST /api/emergency/sos               { phrase_used, location? }
```

---

## Security Architecture

```
Browser
  │
  │  HTTPS only
  ▼
CDN / Vercel Edge (static SPA)
  │
  │  HTTPS + CORS (origin whitelist, not *)
  ▼
Backend API (Express + Helmet)
  │
  ├── Rate limiting (per-route, per-user)
  ├── JWT verification middleware
  ├── Input validation (Zod schemas)
  └── Supabase RLS (database-level auth enforcement)
```

No secrets ever reach the frontend bundle. All keys stay server-side.

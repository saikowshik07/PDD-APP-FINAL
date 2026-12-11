# SignVision AI — Security Review

## Executive Summary

The application has **6 critical security vulnerabilities** that must be resolved before production deployment. The most severe issues are real credentials committed to version control, an authentication bypass in Google login, and client-side OTP simulation that allows full authentication bypass. These are not theoretical risks — they are exploitable today.

---

## Critical Findings

### SEC-CRIT-001 — Committed Credentials (MUST FIX IMMEDIATELY)

**Location**: `.env`, `render.yaml`  
**Evidence**:
```
SMTP_PASS=rqvpesdblrvyhpww
SMTP_USER=saikowshikr18@gmail.com
JWT_SECRET=signvision-super-secret-jwt-hash-key
```

**Impact**: Anyone with repository read access can:
1. Send emails from `saikowshikr18@gmail.com` (phishing, spam)
2. Forge valid JWT tokens (access any user account)
3. Access email OTP codes in SMTP server logs

**Fix**:
1. Immediately revoke the Gmail App Password
2. Generate new `JWT_SECRET` using `openssl rand -hex 64`
3. Add `.env` to `.gitignore` (it is currently tracked)
4. Add `render.yaml` credential values to Render's secret environment panel — not inline in the YAML
5. Consider a git history rewrite (`git filter-repo`) or treat old credential as permanently compromised

### SEC-CRIT-002 — Google Auth Bypass

**Location**: `frontend/src/components/AuthView.jsx:248-260`  
**Evidence**:
```js
const handleGoogleLogin = async () => {
  const payload = {
    name: "Google Presenter",
    email: `google_user_${Math.floor(Math.random()*10000)}@gmail.com`
  };
  const data = await makeAPIRequest('/api/auth/google', 'POST', payload);
```

**Impact**: This is not Google OAuth. It sends a randomly generated email to the server, which creates/logs in a new user. Any attacker can:
- Authenticate as any `google_user_*@gmail.com` address
- Access the dashboard without any real credential
- Enumerate accounts by guessing email patterns

**Fix**: Either implement real Google OAuth (Firebase Auth or Supabase Google provider — both verify the identity with Google's servers and return a verified ID token), or remove the Google login button entirely until implemented correctly.

### SEC-CRIT-003 — OTP Client-Side Bypass

**Location**: `frontend/src/components/AuthView.jsx:86-122, 131-166, 192-209, 268-280`  
**Evidence**:
```js
const simCode = Math.floor(1000 + Math.random() * 9000).toString();
setSimulatedPhoneOTPCode(simCode);
console.log(`[SMS OTP SERVICE] Phone verification code for ${phoneVal} is: ${simCode}`);

// Later...
if (code === simulatedPhoneOTPCode) {
  data = await makeAPIRequest('/api/auth/phone', 'POST', { phone: phoneVal });
```

**Impact**: 
1. The real OTP is logged to the browser console — visible to any user opening DevTools
2. If the frontend's generated `simCode` matches what the user enters, the server-side OTP verification is completely skipped
3. Server endpoint `/api/auth/phone` creates/authenticates a user with only a phone number and no verification

**Fix**: Remove ALL client-side OTP generation and simulation. Remove ALL bypass branches (`if (code === simulatedPhoneOTPCode)`). The server is the ONLY authority on OTP validity.

### SEC-CRIT-004 — Weak JWT Secret with Hardcoded Fallback

**Location**: `backend/server.js:37`  
**Evidence**:
```js
const JWT_SECRET = process.env.JWT_SECRET || 'signvision-super-secret-jwt-hash-key';
```

**Impact**: If `JWT_SECRET` is not set, a known, publicly-readable string is used to sign all tokens. An attacker who reads the source can forge any user's token.

**Fix**:
```js
const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET || JWT_SECRET.length < 32) {
  throw new Error('JWT_SECRET environment variable must be set (minimum 32 chars)');
}
```

### SEC-CRIT-005 — API URL Hardcoded to HTTP Localhost

**Location**: `frontend/src/App.jsx:11`  
**Evidence**: `const API_URL = "http://localhost:5000";`

**Impact**: 
1. In production, all API calls fail (backend is not at localhost)
2. Even if the URL is changed manually, plain HTTP transmits tokens and OTPs in cleartext

**Fix**: 
```js
const API_URL = import.meta.env.VITE_API_URL;
if (!API_URL) throw new Error('VITE_API_URL environment variable is required');
```
Backend must be served over HTTPS in production.

### SEC-CRIT-006 — OTP Values Logged to Server Console

**Location**: `backend/server.js:324, 679`  
**Evidence**:
```js
console.log(`[SMTP DEBUG OTP] Registration OTP for ${email} is ${otp}`);
console.log(`[SMTP DEBUG OTP] Password reset OTP for ${email} is ${otp}`);
```

**Impact**: Any system with server log access (Render dashboard, log aggregators, monitoring tools) exposes every OTP sent to users.

**Fix**: Remove these lines entirely.

---

## High Findings

### SEC-HIGH-001 — CORS Wildcard

**Location**: `backend/server.js:219-225`  
**Evidence**: `'Access-Control-Allow-Origin': '*'`

**Fix**:
```js
const ALLOWED_ORIGINS = process.env.ALLOWED_ORIGINS?.split(',') || ['http://localhost:5173'];

// In Express (target):
app.use(cors({
  origin: (origin, callback) => {
    if (!origin || ALLOWED_ORIGINS.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true
}));
```

### SEC-HIGH-002 — 4-Digit OTP (Brute-Forceable)

**Current**: `Math.floor(1000 + Math.random() * 9000)` — 9000 possibilities  
**Attack**: With the 60 req/min global rate limit and no per-OTP invalidation on failed attempts, an attacker can attempt all 9000 codes in 150 minutes across 9000 requests.

**Fix**:
- Use 6-digit OTPs (900,000 combinations)
- Invalidate OTP after 3 failed attempts
- Apply per-email/phone rate limiting (max 3 send requests per 15 minutes)

### SEC-HIGH-003 — Missing Security Headers

**Current**: No Helmet or security headers configured.  
**Fix** (Express + Helmet):
```js
import helmet from 'helmet';
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "https://cdn.jsdelivr.net", "https://unpkg.com"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://cdnjs.cloudflare.com"],
      imgSrc: ["'self'", "data:", "https:"],
      connectSrc: ["'self'", process.env.VITE_API_URL]
    }
  },
  hsts: { maxAge: 31536000, includeSubDomains: true, preload: true }
}));
```

### SEC-HIGH-004 — JWT in localStorage (XSS Risk)

**Current**: `localStorage.setItem('authToken', data.token)`  
**Risk**: If any XSS vulnerability exists (inline scripts from CDN, unescaped user content), an attacker can steal tokens.

**Target Fix**: Use `httpOnly` cookies (not accessible to JavaScript):
```js
// Backend (Express):
res.cookie('access_token', token, {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'strict',
  maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
});
```
This requires updating the auth middleware to read from `req.cookies` instead of `req.headers.authorization`.

### SEC-HIGH-005 — Faculty Demo Panel in All Sessions

**Current**: `FacultyDemoControl` is always rendered for logged-in users.  
**Risk**: Any user can click "Unlock All Achievements" and award themselves 2450 XP. In a real production system with leaderboards, this is gamification fraud.

**Fix**: Gate behind `VITE_DEMO_MODE=true` env variable. Never set this in production.

---

## Medium Findings

### SEC-MEDIUM-001 — No Input Validation on Backend

Most endpoints accept any JSON body without schema validation.

**Target Fix** (using Zod in Express):
```js
import { z } from 'zod';

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8).max(100)
});

// Middleware
const validate = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.body);
  if (!result.success) {
    return res.status(400).json({ error: result.error.flatten() });
  }
  req.body = result.data;
  next();
};

router.post('/login', validate(loginSchema), loginController);
```

### SEC-MEDIUM-002 — No Rate Limiting on Auth Endpoints

The current rate limiter (60 req/min global) does not prevent targeted attacks on specific emails.

**Target Fix**:
```js
import rateLimit from 'express-rate-limit';

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,  // 15 minutes
  max: 10,                     // 10 attempts per window per IP
  message: { error: 'Too many auth attempts. Please wait 15 minutes.' }
});

router.post('/login', authLimiter, validate(loginSchema), loginController);
router.post('/register/send-otp', authLimiter, ...);
```

### SEC-MEDIUM-003 — No HTTPS on Backend

**Current**: `http.createServer()`  
**Fix**: In production, deploy behind a reverse proxy (Render, Vercel, Nginx) that terminates TLS. The Node.js server itself does not need to handle TLS directly when deployed on PaaS.

### SEC-MEDIUM-004 — XP Points Not Server-Validated

**Current**: The `handleUnlockAchievements` function sends `xp_points: 2450` directly from the frontend.  
**Fix**: XP should only be granted server-side as a result of verified actions (quiz answer, gesture detection, SOS trigger). Remove any endpoint that accepts arbitrary XP values from the client.

---

## Implemented Controls (Existing — Preserve These)

| Control | Location | Notes |
|---------|----------|-------|
| Password hashing (bcrypt) | `server.js:68-80` | Correct, 10 rounds |
| Password complexity validation | `server.js:386-388` | Good — replicate on frontend |
| OTP expiry (5 minutes) | `server.js:325, 539` | Correct |
| Registration token (10 min) | `server.js:360-363` | Good flow |
| Per-IP rate limiting | `server.js:199-213` | Exists but too coarse |
| Auth middleware | `server.js:232-250` | Functional, upgrade to Express middleware |
| Email enumeration protection | `server.js:676` | "If email exists..." — correct |

---

## Security Checklist for Production Go-Live

- [ ] `.env` contains no real credentials (they are in Render/Vercel secret env)
- [ ] `render.yaml` contains no inline secret values
- [ ] Gmail App Password rotated after credential exposure
- [ ] JWT_SECRET is 64+ chars, randomly generated, different per environment
- [ ] OTP simulation code removed from frontend
- [ ] Google login either fully implemented or button removed
- [ ] API URL is HTTPS (not HTTP)
- [ ] CORS allows only production domain(s)
- [ ] Helmet security headers enabled
- [ ] Faculty demo panel not visible to production users
- [ ] OTP debug console.log removed from server
- [ ] 6-digit OTPs implemented
- [ ] Rate limiting per-route, not just global
- [ ] Server validates all input schemas with Zod

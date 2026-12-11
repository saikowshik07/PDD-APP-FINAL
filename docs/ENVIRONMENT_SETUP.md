# SignVision AI — Environment Setup Guide

## Quick Start

```bash
cp .env.example .env
# Fill in values in .env
npm install
npm run dev      # starts backend
cd frontend && npm run dev  # starts frontend
```

---

## Variables Reference

### Backend Variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `PORT` | No | `5000` | Backend HTTP port |
| `NODE_ENV` | No | `development` | Node environment flag |
| `JWT_SECRET` | **Yes** | — | HS256 signing secret. Min 32 chars. Generate: `openssl rand -hex 64` |
| `SMTP_HOST` | Yes (email OTP) | `smtp.gmail.com` | SMTP mail server hostname |
| `SMTP_PORT` | Yes (email OTP) | `465` | SMTP port (465=SSL, 587=TLS) |
| `SMTP_USER` | Yes (email OTP) | — | SMTP login username |
| `SMTP_PASS` | Yes (email OTP) | — | SMTP password or App Password |
| `SMTP_FROM` | No | `noreply@signvision.ai` | Sender address in emails |
| `TWILIO_ACCOUNT_SID` | Yes (phone OTP) | — | Twilio Account SID from console |
| `TWILIO_AUTH_TOKEN` | Yes (phone OTP) | — | Twilio Auth Token |
| `TWILIO_PHONE_NUMBER` | Yes (phone OTP) | — | Twilio outbound number (E.164: `+15017122661`) |
| `ALLOWED_ORIGINS` | Yes (production) | `http://localhost:5173` | Comma-separated list of allowed CORS origins |
| `SUPABASE_URL` | Yes (Supabase mode) | — | Your Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes (Supabase mode) | — | Service role key (server-side only) |

### Frontend Variables (Vite)

All frontend variables must be prefixed with `VITE_` to be included in the build.

| Variable | Required | Description |
|----------|----------|-------------|
| `VITE_API_URL` | **Yes** | Backend API base URL. E.g. `https://api.signvision.ai` |
| `VITE_APP_NAME` | No | Display name |
| `VITE_DEMO_MODE` | No | Set `true` to show Faculty Demo Control overlay |
| `VITE_SUPABASE_URL` | Yes (Supabase) | Public Supabase URL (safe in frontend) |
| `VITE_SUPABASE_ANON_KEY` | Yes (Supabase) | Anon key (safe — RLS enforces access) |

---

## Per-Environment Configuration

### Local Development

```bash
# .env
APP_ENV=development
PORT=5000
VITE_API_URL=http://localhost:5000
JWT_SECRET=<generate with openssl rand -hex 64>
SMTP_USER=your.dev@gmail.com
SMTP_PASS=<gmail app password>
ALLOWED_ORIGINS=http://localhost:5173
```

### Staging (Render / Vercel)

```bash
APP_ENV=staging
PORT=5000
VITE_API_URL=https://signvision-api-staging.onrender.com
JWT_SECRET=<strong random secret — different from dev>
ALLOWED_ORIGINS=https://signvision-staging.vercel.app
```

Set via Render Dashboard → Environment → Secret Files (never in `render.yaml`).

### Production

```bash
APP_ENV=production
VITE_API_URL=https://api.signvision.ai
JWT_SECRET=<strong random secret — different from staging>
ALLOWED_ORIGINS=https://signvision.ai,https://www.signvision.ai
```

---

## Secret Generation

```bash
# JWT Secret (64-byte hex = 128 chars)
openssl rand -hex 64

# Or using Node.js
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

---

## Gmail App Password Setup

1. Enable 2-Factor Authentication on the Gmail account
2. Go to Google Account → Security → App Passwords
3. Create an App Password for "Mail" / "Other"
4. Use the 16-character generated password as `SMTP_PASS`
5. **Important**: For production, use a transactional email service (Resend, SendGrid, Postmark) instead of Gmail. Gmail has rate limits (500 emails/day) and is not designed for application use.

---

## Twilio Setup

1. Sign up at twilio.com
2. Verify a phone number to send from
3. Copy Account SID and Auth Token from the Twilio Console
4. Set `TWILIO_PHONE_NUMBER` in E.164 format (e.g., `+15017122661`)

---

## Supabase Setup

1. Create a project at supabase.com
2. Run `database/migrations/001_initial_schema.sql` in the SQL editor
3. Add the contacts table (see `docs/SUPABASE_SECURITY_AUDIT.md`)
4. From Project Settings → API:
   - `Project URL` → `SUPABASE_URL` and `VITE_SUPABASE_URL`
   - `anon public` key → `VITE_SUPABASE_ANON_KEY`
   - `service_role` key → `SUPABASE_SERVICE_ROLE_KEY` (NEVER expose in frontend)

---

## Verifying Configuration

On backend startup, add validation (see REFACTOR_PLAN.md Step 2.1):
```
[✓] JWT_SECRET set (64 chars)
[✓] SMTP credentials configured
[✓] TWILIO credentials configured
[✓] CORS origins: http://localhost:5173
[!] SUPABASE not configured — using fallback JSON db
```

The server should refuse to start in production mode if `JWT_SECRET` is missing.

---

## Security Checklist

Before deploying to production:
- [ ] `.env` is in `.gitignore` (verify with `git status`)
- [ ] `render.yaml` does NOT contain credential values (use Render secret env vars)
- [ ] `JWT_SECRET` is at least 64 characters and randomly generated
- [ ] `JWT_SECRET` differs between dev, staging, and production
- [ ] Gmail App Password has been rotated if the old one (`rqvpesdblrvyhpww`) was ever committed
- [ ] `VITE_SUPABASE_ANON_KEY` does NOT equal `SUPABASE_SERVICE_ROLE_KEY`
- [ ] `SUPABASE_SERVICE_ROLE_KEY` does NOT appear in any `VITE_*` variable
- [ ] `ALLOWED_ORIGINS` contains only your production domain(s)

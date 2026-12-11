# SignVision AI — Deployment Guide

## Architecture Overview

```
Internet
    │
    ▼
[Render (Backend)]  ←→  [Vercel (Frontend SPA)]
    │
    ▼
[Flat JSON file DB]   or   [Supabase PostgreSQL]
```

Both services connect via HTTPS. The frontend is a static SPA (Vite build output). The backend is a Node.js HTTP server.

---

## Quick Deploy (Render)

1. Fork or push the repo to GitHub
2. Go to render.com → New Web Service
3. Connect your GitHub repo
4. Set Build Command: `npm install && cd frontend && npm install && npm run build`
5. Set Start Command: `node backend/server.js`
6. Add environment variables (see below)
7. Deploy

---

## Environment Variables (Production)

Set these in the Render Dashboard under Environment → Secret Files. Do NOT put secret values in `render.yaml`.

```
# Required
JWT_SECRET=<generate: openssl rand -hex 64>
SMTP_USER=<your gmail>
SMTP_PASS=<16-char app password>
TWILIO_ACCOUNT_SID=<from Twilio console>
TWILIO_AUTH_TOKEN=<from Twilio console>
TWILIO_PHONE_NUMBER=+1XXXXXXXXXX
ALLOWED_ORIGINS=https://signvision.ai,https://www.signvision.ai

# Optional — Supabase (when ready to migrate from JSON DB)
SUPABASE_URL=https://xxxx.supabase.co
SUPABASE_SERVICE_ROLE_KEY=<service role key — server only>

# Frontend (set these in Vercel or as Vite build args)
VITE_API_URL=https://your-backend.onrender.com
VITE_DEMO_MODE=false
```

---

## Render Configuration (`render.yaml`)

The `render.yaml` should NOT contain secret values. Use it only for non-secret config:

```yaml
services:
  - type: web
    name: signvision-api
    env: node
    buildCommand: npm install
    startCommand: node backend/server.js
    healthCheckPath: /api/health
    envVars:
      - key: NODE_ENV
        value: production
      - key: PORT
        value: 5000
      # Secret values set via Render Dashboard, NOT here:
      # JWT_SECRET, SMTP_*, TWILIO_*, SUPABASE_*
```

---

## Docker Deployment (Self-Hosted)

### Prerequisites
- Docker 24+
- Docker Compose v2

### Steps

```bash
# 1. Clone the repo
git clone <repo-url>
cd signvision-ai

# 2. Create .env from the example
cp .env.example .env
# Fill in all required values

# 3. Build and start
docker compose up -d

# 4. Verify health
curl http://localhost:5000/api/health
```

### Rebuild after code changes

```bash
docker compose up -d --build
```

### View logs

```bash
docker compose logs -f backend
```

### Stop

```bash
docker compose down
```

### With Nginx (TLS termination for self-hosted)

```bash
# Start with the nginx profile
docker compose --profile with-nginx up -d
```

You must place SSL certificates in `./nginx/certs/` and create `./nginx/nginx.conf`:

```nginx
server {
    listen 443 ssl;
    server_name signvision.ai;

    ssl_certificate /etc/ssl/certs/fullchain.pem;
    ssl_certificate_key /etc/ssl/certs/privkey.pem;

    location / {
        proxy_pass http://backend:5000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}

server {
    listen 80;
    server_name signvision.ai;
    return 301 https://$host$request_uri;
}
```

---

## Serving the Frontend

### Option A: Render Static Site (Recommended)

1. Go to Render → New Static Site
2. Build Command: `cd frontend && npm install && npm run build`
3. Publish Directory: `frontend/dist`
4. Set `VITE_API_URL` as a build variable (not a secret — it's baked into the JS bundle)

### Option B: Vercel

```bash
cd frontend
npx vercel --prod
```

Set environment variable `VITE_API_URL` in Vercel project settings → Build & Development Settings.

### Option C: Backend Serves Frontend

The Node.js server can serve the built frontend (the Dockerfile does this). Add static file serving:

```js
// In Express server (after migration from native http):
import { fileURLToPath } from 'url';
import path from 'path';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST = path.join(__dirname, '..', 'frontend', 'dist');

app.use(express.static(DIST));

// Catch-all: serve index.html for hash routing
app.get('*', (req, res) => {
  res.sendFile(path.join(DIST, 'index.html'));
});
```

---

## Health Check Endpoint

The backend must expose `/api/health` for Docker and Render health monitoring:

```js
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    uptime: process.uptime(),
    timestamp: new Date().toISOString()
  });
});
```

---

## CI/CD Pipeline

Two GitHub Actions workflows are configured:

### `ci.yml` — Runs on every push and PR
- Backend tests (Vitest + Supertest)
- Frontend build (Vite)
- Frontend unit tests (Vitest + RTL)
- npm audit (high-severity vulnerabilities block merge)
- Secret scan (Gitleaks)
- ESLint

### `deploy.yml` — Runs on push to `main` or manual trigger
- `staging` — Triggers Render deploy hook for staging service
- `production` — Manual trigger only, requires staging deploy first

### GitHub Secrets to Configure

| Secret | Description |
|--------|-------------|
| `RENDER_STAGING_DEPLOY_HOOK` | Deploy hook URL from Render staging service |
| `RENDER_PRODUCTION_DEPLOY_HOOK` | Deploy hook URL from Render production service |

Get deploy hook URLs: Render Dashboard → Your Service → Settings → Deploy Hook

---

## Database: Migrating from JSON to Supabase

1. Run the schema in Supabase SQL editor:
   ```
   database/schema.sql
   ```
2. Add the contacts table (from `docs/SUPABASE_SECURITY_AUDIT.md`)
3. Fix all missing RLS policies (from `docs/SUPABASE_SECURITY_AUDIT.md`)
4. Set `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` environment variables
5. Update backend to use `@supabase/supabase-js` instead of `fs.readFileSync`
6. Migrate existing users from `database/db.json` to Supabase (one-time script)

---

## Rollback Procedure

### Render

1. Go to Render Dashboard → Your Service → Deploys
2. Click on the last successful deploy
3. Click "Rollback to this deploy"

### Docker (Self-Hosted)

```bash
# Tag current build before deploying new version
docker tag signvision-ai:latest signvision-ai:backup-$(date +%Y%m%d)

# If new deploy fails, restore
docker tag signvision-ai:backup-<date> signvision-ai:latest
docker compose up -d
```

---

## Pre-Deployment Checklist

- [ ] All CI checks green (tests, audit, lint, secret scan)
- [ ] `.env` is NOT committed (`git status` shows no `.env`)
- [ ] `render.yaml` contains no secret values
- [ ] JWT_SECRET is different from development and staging
- [ ] Gmail App Password rotated (if old `rqvpesdblrvyhpww` was ever in git history)
- [ ] `VITE_DEMO_MODE=false` for production build
- [ ] `ALLOWED_ORIGINS` contains only production domains
- [ ] `/api/health` returns 200
- [ ] Frontend loads over HTTPS with no mixed-content warnings
- [ ] OTP email arrives (test with a real address before go-live)

# SignVision AI — Production Deployment Guide

## 1. Combined Express + Private Python ML Inference (Recommended)

The production [Dockerfile](file:///c:/Users/USER/Desktop/PDD%20-%20app/Dockerfile) and [render.yaml](file:///c:/Users/USER/Desktop/PDD%20-%20app/render.yaml) run **both** services in one container:
- Private Python 3.12 FastAPI inference (`127.0.0.1:8000`, `backend/ai_service.py --serve`) with `backend/ml/saved_models/{isl,asl}.joblib` and `hand_landmarker.task`
- Public Node.js Express backend (`$PORT`, `backend/server.js`) serving `/api/*` and the built `frontend/dist` web app

### Deploy to Render (₹0 Free Tier + Existing Supabase)
1. Push this repository to GitHub (`.gitignore` excludes `.env`, `mobile/local.properties`, and APKs).
2. In Render Dashboard: **New + → Blueprint** (or **New Web Service → Docker** using `Dockerfile`).
3. [render.yaml](file:///c:/Users/USER/Desktop/PDD%20-%20app/render.yaml) is configured for **plan: free** (\$0/month) with **no paid persistent disk**. User, contact, translation, and SOS data persist in your existing Supabase database; idle services sleep after 15 minutes of inactivity (~30–60s cold start).
4. Set required secret environment variables in Render Dashboard:
   - `JWT_SECRET` (64+ random hex chars)
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `ALLOWED_ORIGINS` (your Render `https://...` URL and any separate frontend domain)
5. Verify live HTTPS endpoints from outside your local network:
   - `GET https://<your-app>.onrender.com/api/health`
   - `GET https://<your-app>.onrender.com/api/models/status`

## 2. Build Distributable Production Android APK

Once the HTTPS backend URL is live:
```powershell
cd mobile
.\gradlew.bat :app:assembleRelease -PPROD_API_BASE_URL=https://<your-app>.onrender.com
```
- `release` builds block `http://`, `localhost`, `10.0.2.2`, and private LAN IPs, disable cleartext HTTP (`cleartextTrafficPermitted="false"`), and always use `R.string.api_base_url` (ignoring any local override).
- To produce a release-signed APK/AAB for distribution, add a signing keystore (`storeFile`, `storePassword`, `keyAlias`, `keyPassword`) in `mobile/app/build.gradle.kts` / `keystore.properties`.

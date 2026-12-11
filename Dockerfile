# ---- Stage 1: Build frontend ----
FROM node:20-alpine AS frontend-builder

WORKDIR /app/frontend

COPY frontend/package*.json ./
RUN npm ci --ignore-scripts

COPY frontend/ .
ARG VITE_API_URL=""
ARG VITE_APP_NAME="SignVision AI"
ARG VITE_DEMO_MODE=false
ENV VITE_API_URL=$VITE_API_URL
ENV VITE_APP_NAME=$VITE_APP_NAME
ENV VITE_DEMO_MODE=$VITE_DEMO_MODE

RUN npm run build


# ---- Stage 2: Python 3.12 ML Inference + Node.js 20 Express Backend ----
FROM python:3.12-slim AS production

WORKDIR /app

# Install Node.js 20 LTS and runtime libs required by MediaPipe / scikit-learn
RUN apt-get update && apt-get install -y --no-install-recommends \
    curl ca-certificates gnupg libglib2.0-0 libgl1 libgomp1 \
    && curl -fsSL https://deb.nodesource.com/setup_20.x | bash - \
    && apt-get install -y --no-install-recommends nodejs \
    && rm -rf /var/lib/apt/lists/*

# Install Python ML inference dependencies
COPY backend/requirements.txt ./backend/requirements.txt
RUN pip install --no-cache-dir -r backend/requirements.txt

# Install production Node backend dependencies
COPY package*.json ./
RUN npm ci --omit=dev --ignore-scripts

# Copy backend source, ML models (.joblib + HandLandmarker), and database seed
COPY backend/ ./backend/
COPY database/ ./database/
COPY docker-entrypoint.sh ./docker-entrypoint.sh
RUN chmod +x ./docker-entrypoint.sh

# Copy built frontend into backend's static serving path
COPY --from=frontend-builder /app/frontend/dist ./frontend/dist

ENV DB_FILE=/app/database/db.json
ENV INFERENCE_PORT=8000
ENV INFERENCE_SERVICE_URL=http://127.0.0.1:8000
ENV PORT=5000

# Non-root user for security
RUN groupadd -r appgroup && useradd -r -g appgroup -m appuser \
    && chown -R appuser:appgroup /app
USER appuser

EXPOSE 5000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 5000) + '/api/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

ENTRYPOINT ["./docker-entrypoint.sh"]

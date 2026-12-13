#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# GENVAR CONNECT — Script Deployment Produksi Google Cloud Run (HTTPS Permanen)
# Mendukung penuh Supabase PostgreSQL Session Pooler TANPA membutuhkan Cloud SQL.
# PT GENVAR WORLD — GJTV TELEVISIÓN HD
# ==============================================================================

SERVICE_NAME="${SERVICE_NAME:-genvar-connect}"
REGION="${REGION:-asia-southeast1}"

echo "================================================================"
echo " GENVAR CONNECT — Cloud Run Deployment (Supabase PostgreSQL)"
echo " Service : $SERVICE_NAME"
echo " Region  : $REGION (Singapore)"
echo "================================================================"

if ! command -v gcloud >/dev/null 2>&1; then
  echo "ERROR: gcloud CLI tidak ditemukan. Jalankan script ini di Google Cloud Shell."
  exit 1
fi

PROJECT_ID="$(gcloud config get-value project 2>/dev/null || true)"
if [ -z "$PROJECT_ID" ]; then
  read -r -p "Masukkan Google Cloud Project ID Anda: " PROJECT_ID
  gcloud config set project "$PROJECT_ID"
fi

echo "Project aktif: $PROJECT_ID"
echo "Mengaktifkan API Cloud Run, Cloud Build, dan Artifact Registry..."
gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com --quiet

# 1. Pastikan CONNECT_SESSION_SECRET kuat (>= 32 karakter acak, tanpa fallback dev)
if [ -z "${CONNECT_SESSION_SECRET:-}" ]; then
  if command -v openssl >/dev/null 2>&1; then
    CONNECT_SESSION_SECRET="$(openssl rand -hex 32)"
    echo "OK: CONNECT_SESSION_SECRET acak kuat (64 hex) dibuat otomatis di memori sesi."
  else
    CONNECT_SESSION_SECRET="$(head -c 32 /dev/urandom | od -An -tx1 | tr -d ' \n')"
    echo "OK: CONNECT_SESSION_SECRET acak kuat dibuat otomatis di memori sesi."
  fi
fi

# 2. Kredensial Supabase Session Pooler (tidak membutuhkan Cloud SQL)
echo ""
echo "--- Konfigurasi Database Supabase (Project: zdhhhbfgmsjjkxrmyhme) ---"
echo "Ambil URI Session Pooler (port 5432) dari Dashboard Supabase -> Connect -> Session pooler."
read -r -s -p "DATABASE_URL (Supabase Session Pooler URI, tidak ditampilkan): " INPUT_DATABASE_URL
echo ""

# 3. Kredensial Opsional Nomerin
echo ""
echo "--- Konfigurasi Opsional Nomerin Reseller API (Tekan Enter untuk lewati) ---"
read -r -s -p "NOMERIN_API_KEY (opsional, tidak ditampilkan): " INPUT_NOMERIN_API_KEY
echo ""
read -r -s -p "NOMERIN_WEBHOOK_SECRET (opsional, tidak ditampilkan): " INPUT_NOMERIN_WEBHOOK_SECRET
echo ""

ENV_FILE="$(mktemp)"
chmod 600 "$ENV_FILE"
trap 'rm -f "$ENV_FILE"' EXIT

cat > "$ENV_FILE" <<EOF
NODE_ENV: "production"
CONNECT_SESSION_SECRET: "${CONNECT_SESSION_SECRET}"
SUPABASE_URL: "https://zdhhhbfgmsjjkxrmyhme.supabase.co"
SUPABASE_PROJECT_REF: "zdhhhbfgmsjjkxrmyhme"
SQL_SSL: "true"
EOF

if [ -n "$INPUT_DATABASE_URL" ]; then
  echo "DATABASE_URL: \"${INPUT_DATABASE_URL}\"" >> "$ENV_FILE"
fi
if [ -n "$INPUT_NOMERIN_API_KEY" ]; then
  echo "NOMERIN_API_KEY: \"${INPUT_NOMERIN_API_KEY}\"" >> "$ENV_FILE"
fi
if [ -n "$INPUT_NOMERIN_WEBHOOK_SECRET" ]; then
  echo "NOMERIN_WEBHOOK_SECRET: \"${INPUT_NOMERIN_WEBHOOK_SECRET}\"" >> "$ENV_FILE"
fi

echo ""
echo "Memulai build & deploy ke Google Cloud Run..."
gcloud run deploy "$SERVICE_NAME" \
  --source . \
  --region "$REGION" \
  --platform managed \
  --allow-unauthenticated \
  --port 3000 \
  --env-vars-file "$ENV_FILE" \
  --quiet

SERVICE_URL="$(gcloud run services describe "$SERVICE_NAME" --region "$REGION" --format='value(status.url)')"
if [ -z "$SERVICE_URL" ]; then
  echo "ERROR: Service URL tidak terbaca setelah deploy."
  exit 1
fi

echo "Menyetel APP_URL permanen ke: $SERVICE_URL"
gcloud run services update "$SERVICE_NAME" \
  --region "$REGION" \
  --update-env-vars "APP_URL=${SERVICE_URL}" \
  --quiet

echo ""
echo "Memverifikasi endpoint produksi..."
HEALTH_RES="$(curl -fsS "${SERVICE_URL}/api/health" || true)"
OTP_STATUS="$(curl -sS -o /dev/null -w "%{http_code}" -X POST "${SERVICE_URL}/api/connect/webhook/otp-inbound" -H "Content-Type: application/json" -d '{"test":"ping"}' || true)"

echo "================================================================"
echo " DEPLOYMENT SELESAI"
echo " URL Aplikasi Utama  : ${SERVICE_URL}"
echo " Health Check        : ${HEALTH_RES}"
echo " OTP Inbound Webhook : ${SERVICE_URL}/api/connect/webhook/otp-inbound (HTTP ${OTP_STATUS})"
echo " Nomerin Webhook     : ${SERVICE_URL}/webhook/nomerin"
echo " Alias Nomerin       : ${SERVICE_URL}/api/connect/webhook/nomerin"
echo "================================================================"

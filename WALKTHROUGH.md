# AdPulse — Walkthrough & Status

## How to Run

```bash
# 1. Start infra (Redis + Kafka)
docker-compose -f infra/docker-compose.yml up -d redis zookeeper kafka kafka-init

# 2. Backend (in /backend)
uvicorn app.main:app --reload --port 8000

# 3. Frontend (in /adpulse-webapp)
bun run dev   # → http://localhost:5173
```

> Airflow and the full Docker stack: `docker-compose -f infra/docker-compose.yml up -d`

---

## Architecture

```
Browser (Vite :5173)
  │  proxy /api → localhost:8000
  ▼
FastAPI (:8000)
  ├── Clerk JWT auth (every route)
  ├── Supabase (Postgres + RLS)
  ├── Redis (cache / Celery broker)
  ├── Gemini / Groq (AI generation)
  └── Razorpay (subscriptions)

Infra (Docker)
  ├── Kafka + Zookeeper (event bus)
  └── Airflow (DAG orchestration)
```

---

## Feature Status

| Page | Backend | Notes |
|------|---------|-------|
| Dashboard (overview) | ✅ | Live analytics from Supabase |
| Campaigns | ✅ | Full CRUD, variants, A/B |
| Ads (generate) | ✅ | Gemini image + Groq copy |
| Analytics | ✅ | CTR, impressions, charts |
| Products | ✅ | Catalog, image upload (MinIO) |
| CRM | ✅ | Contacts via HubSpot stub |
| Gallery | ✅ | Generated creatives, Canvas editor |
| Boilerplate Engine | ✅ | Trend discovery + templates |
| Twitter Analytics | ✅ | Live scraper + AI summary |
| Workflow | ✅ | Multi-step campaign flows |
| Ingestion | ✅ | Document upload → vector store |
| Billing | ⚠️ | Razorpay integrated; plan_id must exist in your account |
| Pipeline | ⚠️ | Shows Kafka/Airflow status — requires Docker infra |
| AI Assistant | ✅ | Groq-powered chat |

---

## Known Issues & Remaining Work

### Kafka / Airflow showing Offline
- **Cause**: These are Docker-only services. Run the full docker-compose stack.
- **Fix applied**: Changed `KAFKA_BOOTSTRAP_SERVERS` from Docker-internal `kafka:9092` → `localhost:9092` so the backend running on host can probe correctly.

### Razorpay errors
- The `create-subscription` endpoint now wraps the SDK call in `asyncio.to_thread` with proper 502 error propagation.
- **Remaining**: The plan ID `plan_SkRALoPEZAQKMx` must exist in your Razorpay test dashboard. If it doesn't, create a plan there and update `RAZORPAY_PLAN_PRO_MONTHLY` in `backend/.env`.
- Set `USE_MOCK_DATA=true` to test billing UI without real Razorpay calls.

### Mock Data
- Toggle `USE_MOCK_DATA=true/false` in `backend/.env` and **restart the backend**.
- When `true`, all endpoints return seeded mock data from `backend/app/mock_data.py`.
- When `false` + Supabase tables empty → pages show empty state (not mock). Seed data or use the UI to create records.

### 3D Models (fixed this session)
- Added `ProductCube` → Products header
- Added `DataParticles` → Boilerplate Engine background  
- Added `HologramScreen` → Gallery header
- Canvas page intentionally has no 3D (full-screen canvas editor)

### Remaining / Not Yet Integrated
- **Facebook / Instagram posting**: `FACEBOOK_APP_ID=REPLACE_ME` — needs Meta app credentials
- **HubSpot CRM sync**: API key placeholder — replace `HUBSPOT_API_KEY` with real key
- **Clerk Webhook**: `CLERK_WEBHOOK_SECRET=whsec_REPLACE_ME` — needed for user lifecycle events
- **ML Models** (`backend/app/ml/`): CTR model, recommender, sentiment — stubs only, need training data
- **Celery workers**: `celery -A app.celery_app worker` — async tasks for ad generation, CRM sync
- **MinIO** (image storage): Needs MinIO running or swap `minio_service.py` for Supabase Storage
- **Social posting** (Twitter, FB, IG): Auth tokens are present for Twitter; FB needs Meta app

### Environment Variables Checklist
```
backend/.env
  SUPABASE_URL / SUPABASE_ANON_KEY / SUPABASE_SERVICE_ROLE_KEY  ✅
  CLERK_SECRET_KEY / CLERK_JWKS_URL / CLERK_ISSUER              ✅
  GROQ_API_KEY / GEMINI_API_KEY                                  ✅
  RAZORPAY_KEY_ID / KEY_SECRET / PLAN_PRO_MONTHLY                ✅ (verify plan exists)
  TWITTER_* keys                                                 ✅
  FACEBOOK_* keys                                                ❌ REPLACE_ME
  CLERK_WEBHOOK_SECRET                                           ❌ REPLACE_ME
  HUBSPOT_API_KEY                                                ⚠️ check validity

adpulse-webapp/.env.local
  VITE_CLERK_PUBLISHABLE_KEY                                     ✅
  VITE_RAZORPAY_KEY_ID                                           ✅
```

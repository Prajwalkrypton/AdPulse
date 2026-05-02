# AdPulse — Build Summary

> What's been built, what's pending, what needs a real key.

---

## ✅ Completed

### Infrastructure
- Docker Compose stack: Redis, Zookeeper, Kafka, kafka-init, Airflow (LocalExecutor + SQLite — no DB password needed)
- Airflow init fixed: explicit `airflow db migrate` + `users create` command
- Airflow logs + plugins directories mounted
- Redis URL fixed to `localhost:6379` for local dev (not Docker-internal `redis:6379`)

### Backend (FastAPI)
- 9 routers wired under `/api/v1`: `auth`, `campaigns`, `ads`, `analytics`, `products`, `recommendations`, `crm`, `payments`, `pipeline`
- Clerk JWT auth middleware (`clerk_auth.py`) on all protected routes
- Supabase client always connected (service role key), regardless of mock mode
- `USE_MOCK_DATA` flag controls data source only — Supabase client always available
- Redis client non-fatal on connect failure (backend starts even if Docker is down)
- Startup banner with env + mock mode status printed on uvicorn start
- `pydantic[email]` added to requirements (fixes `email-validator` import error)

### Payments (Razorpay)
- `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_PLAN_PRO_MONTHLY` all in `backend/.env`
- Plan ID `plan_SkRALoPEZAQKMx` read from `settings.razorpay_plan_pro_monthly` (not hardcoded)
- `/payments/create-subscription` → creates Razorpay subscription, inserts to Supabase
- `/payments/status/{user_id}` → returns active plan with null-safe Supabase check
- `/payments/webhook` → verifies HMAC signature, updates subscription status
- Frontend Billing tab: live plan status fetch, Razorpay checkout modal on "Upgrade to Pro"
- Enterprise button disabled ("Coming Soon") — no plan ID yet

### Auth (Clerk)
- Backend: `CLERK_SECRET_KEY`, `CLERK_JWKS_URL`, `CLERK_ISSUER` configured
- Frontend: `VITE_CLERK_PUBLISHABLE_KEY` in `adpulse-webapp/.env`
- `ClerkProvider` wraps TanStack Router in frontend

### Airflow DAGs (`infra/airflow/dags/`)
| DAG | Schedule | What it does |
|---|---|---|
| `engagement_sync_dag` | Nightly 03:00 IST | Triggers API engagement sync |
| `model_retrain_dag` | Daily 04:00 IST | Drift check + ML retrain |
| `hubspot_sync_dag` | Every 6 hours | Bidirectional CRM sync |

### Kafka Workers (`backend/app/workers/`)
- `engagement_consumer.py` — processes ad engagement events
- `campaign_event_consumer.py` — campaign lifecycle events
- `crm_sync_consumer.py` — HubSpot mutation queue
- `ad_generation_consumer.py` — async AI generation jobs
- All use `kafka-python` (`from kafka import KafkaConsumer`)

### Frontend
- TanStack Router with file-based routes
- `adpulse-webapp/.env` → `VITE_API_URL`, `VITE_CLERK_PUBLISHABLE_KEY`, `VITE_RAZORPAY_KEY_ID`
- React Query hooks in `useApiHooks.ts` for all API endpoints
- Typed API client in `src/lib/api.ts`

---

## 🔑 Keys Configured

| Key | Status |
|---|---|
| Supabase URL + Service Role | ✅ Real |
| Clerk (backend + frontend) | ✅ Real |
| Gemini API | ✅ Real |
| Razorpay Key ID + Secret | ✅ Real |
| Razorpay Plan (pro_monthly) | ✅ Real (`plan_SkRALoPEZAQKMx`) |
| HubSpot API Key | ✅ Real |
| Groq API Key | ⏳ Replace `gsk_REPLACE_ME` |
| Clerk Webhook Secret | ⏳ Replace (needs ngrok endpoint) |
| Razorpay Webhook Secret | ⏳ Replace (needs Razorpay dashboard webhook) |
| Twitter / Facebook | ⏳ Replace when social posting is needed |

---

## ⏳ Pending

| Item | Notes |
|---|---|
| Enterprise Razorpay plan | Create plan in Razorpay dashboard, add `RAZORPAY_PLAN_ENTERPRISE_MONTHLY` to `.env` |
| Clerk webhook endpoint | Set up ngrok, register in Clerk dashboard, add secret to `.env` |
| Razorpay webhook | Register endpoint in Razorpay dashboard, copy secret to `.env` |
| Kafka consumers running | Workers need to be started manually or added to Docker Compose |
| ML models (Phase 9) | `scikit-learn` + `xgboost` stubs in place, models not trained |
| Social API keys | Twitter/X and Facebook tokens needed for live posting |
| Supabase SQL schema | Already run (`USE_MOCK_DATA=false` active) |

---

## 🗂️ Key Files

| File | Purpose |
|---|---|
| `backend/.env` | All backend secrets + feature flags |
| `adpulse-webapp/.env` | Frontend public keys (VITE_ prefix) |
| `infra/docker-compose.yml` | Local dev services |
| `backend/app/main.py` | FastAPI app + lifespan banner |
| `backend/app/config.py` | Pydantic settings (reads .env) |
| `backend/app/routers/payments.py` | Razorpay endpoints |
| `Run_instructions.md` | How to start everything |

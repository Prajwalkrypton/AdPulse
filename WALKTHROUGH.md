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
| Boilerplate Engine | ✅ | Trend discovery + URL crawler (RAG) + templates |
| Twitter Analytics | ✅ | Live scraper + Feed cards + AI summary + Publish |
| Pipeline Status | ✅ | Right-side slide-in panel, journey graph, Kafka/Airflow |
| Workflow | ✅ | Multi-step campaign flows |
| Ingestion | ✅ | Document upload → vector store |
| Billing | ⚠️ | Razorpay integrated; plan_id must exist in your account |
| Pipeline | ⚠️ | Shows Kafka/Airflow status — requires Docker infra |
| AI Assistant | ✅ | Groq-powered chat |

---

## Twitter Integration — Step-by-Step

### 1. Register Callback URL (one-time setup)
1. Go to [Twitter Developer Portal](https://developer.twitter.com/en/portal/dashboard)
2. Select your App → **Auth settings** → **OAuth 2.0**
3. Add `http://localhost:8000/api/v1/auth/twitter/callback` as an **Authorized redirect URI**
4. Confirm app permissions include `tweet.read tweet.write users.read offline.access`

### 2. Connect your account
1. Open AdPulse → **Settings → Integrations**
2. Click **Connect** on the X (Twitter) card
3. Browser opens Twitter OAuth page — approve access
4. Redirected back to Settings with "Twitter connected" toast

### 3. Run Tweet Analytics
1. Go to **Twitter Analytics** page
2. Click **Run Analysis** — fetches your recent tweets + AI insights
3. Switch tabs: **Overview** (stats), **Charts** (recharts graphs), **Feed** (embedded tweet cards), **AI Insights** (sentiment + recommendations), **Publish** (post new tweet)

### 4. Publish a tweet
1. Generate a caption in **AI Insights → Generate Caption**
2. Click **Go to Publish** → edit the draft (280 char limit shown)
3. Click **Post to Twitter** — live via Twitter API v2

### Troubleshooting
- **"No linked Twitter account found"** → repeat step 2 above
- **"Invalid OAuth state or expired session"** → Redis must be running; check `REDIS_URL=redis://localhost:6380/0`
- **Developer verification required** → complete identity verification on Twitter Developer Portal (email sent to registered address)

---

## Supabase — Required Tables

Run this SQL in **Supabase → SQL Editor** to create the `ingested_documents` table:

```sql
create table if not exists public.ingested_documents (
  id            uuid primary key default gen_random_uuid(),
  store_id      text not null,
  product_id    text,
  filename      text not null,
  doc_type      text not null,
  status        text not null default 'processing',
  chunk_count   int not null default 0,
  entities      jsonb,
  source_url    text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index if not exists idx_ingested_docs_store on public.ingested_documents(store_id);

-- RLS (enable if your project uses row-level security)
alter table public.ingested_documents enable row level security;
create policy "service role full access" on public.ingested_documents
  using (true) with check (true);
```

Without this table the Knowledge Base page returns 500. After creating it, the ingestion flow fully works.

---

## Pipeline Status Sidebar

The **Activity button** (bottom-right, above the AI chat button) slides in the Pipeline Status panel showing:
- **Journey Graph** — 6-stage animated node graph: Ingest → Process → Embed → Boilerplate → Generate → Publish
- **Progress bar** — percentage of stages completed based on pipeline events
- **Infrastructure status** — Redis, Kafka, Airflow, Celery live health indicators
- **Kafka event ticker** — shows active topic names when broker is connected
- **Recent events** — last 8 pipeline events with timestamps and status badges
- **AI guidance** — contextual message explaining where you are in the workflow

Events are polled from `GET /api/v1/pipeline/events` every 30 seconds. Stages turn green as events arrive.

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

### 3D Models — current coverage
All 17 dashboard pages now have a 3D scene component:
- `NeuralOrb` / `AIChip` → Overview, Pipeline, Workflow, Canvas (tools panel)
- `DataParticles` → Campaigns, Analytics, Ingestion
- `HologramScreen` → Ad Studio, Gallery
- `FloatingCrystal` → Billing, Settings, Boilerplate Engine
- `ProductCube` → Products
- `SocialGraph` → Twitter Analytics
- `NeuralOrb` → CRM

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

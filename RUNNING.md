# AdPulse — Complete System Guide

> Full-stack AI ad platform: Vite + TanStack Router · FastAPI · Supabase · Redis · Kafka · Airflow · Razorpay · Twitter OAuth 2.0

---

## Table of Contents

1. [Prerequisites](#1-prerequisites)
2. [Environment Variables](#2-environment-variables)
3. [Running the System](#3-running-the-system)
4. [Connecting Twitter / X](#4-connecting-twitter--x)
5. [Connecting Razorpay (Billing)](#5-connecting-razorpay-billing)
6. [Supabase Database Setup](#6-supabase-database-setup)
7. [Page-by-Page Feature Reference](#7-page-by-page-feature-reference)
8. [Architecture Overview](#8-architecture-overview)
9. [Troubleshooting](#9-troubleshooting)

---

## 1. Prerequisites

| Tool | Version | Install |
|------|---------|---------|
| Docker Desktop | ≥ 4.25 | [docker.com](https://www.docker.com/products/docker-desktop) |
| Bun | ≥ 1.1 | `npm i -g bun` or [bun.sh](https://bun.sh) |
| Python | 3.12 | [python.org](https://www.python.org) |
| uv | latest | `pip install uv` |

---

## 2. Environment Variables

### Backend — `backend/.env`

```env
# ── Core ──────────────────────────────────────────────────────────────────────
ENV=development
DEBUG=true
USE_MOCK_DATA=true          # Set to false to use real Supabase + Redis

# ── Supabase ───────────────────────────────────────────────────────────────────
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=eyJhb...

# ── Gemini AI ──────────────────────────────────────────────────────────────────
GEMINI_API_KEY=AIzaSy...

# ── Redis ──────────────────────────────────────────────────────────────────────
REDIS_URL=redis://localhost:6379/0          # Use redis://redis:6379/0 inside Docker

# ── Kafka ──────────────────────────────────────────────────────────────────────
KAFKA_BOOTSTRAP_SERVERS=localhost:9092      # kafka:29092 inside Docker
KAFKA_ENABLED=false                        # Set true when Kafka container is up

# ── Twitter / X OAuth 2.0 ──────────────────────────────────────────────────────
TWITTER_CLIENT_ID=your_client_id_here
TWITTER_CLIENT_SECRET=your_client_secret_here

# ── Razorpay ───────────────────────────────────────────────────────────────────
RAZORPAY_KEY_ID=rzp_test_...
RAZORPAY_KEY_SECRET=...
RAZORPAY_PRO_PLAN_ID=plan_...             # Create in Razorpay dashboard

# ── Clerk ──────────────────────────────────────────────────────────────────────
CLERK_SECRET_KEY=sk_test_...

# ── Encryption (AES-256 for OAuth tokens) ─────────────────────────────────────
ENCRYPTION_KEY=your-32-byte-hex-key       # openssl rand -hex 32

# ── Airflow ────────────────────────────────────────────────────────────────────
AIRFLOW_BASE_URL=http://localhost:8080
AIRFLOW_HEALTH_TIMEOUT_SECONDS=3
```

### Frontend — `adpulse-webapp/.env.local`

```env
VITE_CLERK_PUBLISHABLE_KEY=pk_test_...
VITE_API_URL=                              # Empty = same-origin proxy (dev server)
VITE_RAZORPAY_KEY_ID=rzp_test_...
```

---

## 3. Running the System

### Option A — Minimal (mock mode, no Docker needed)

```powershell
# Terminal 1 — Backend
cd backend
uv sync
uv run uvicorn app.main:app --reload --port 8000

# Terminal 2 — Frontend
cd adpulse-webapp
bun install
bun run dev
```

Open: **http://localhost:5173**

---

### Option B — Full stack with Docker

```powershell
# 1. Start core infrastructure
cd infra
docker compose up -d redis zookeeper kafka kafka-init minio

# 2. (Optional) Start Airflow
docker compose up -d airflow-init airflow-webserver airflow-scheduler

# 3. Backend (local, with real infra)
cd ../backend
# Edit .env: USE_MOCK_DATA=false, REDIS_URL=redis://localhost:6380/0
uv run uvicorn app.main:app --reload --port 8000

# 4. Frontend
cd ../adpulse-webapp
bun run dev
```

**Service URLs:**

| Service | URL | Credentials |
|---------|-----|-------------|
| Frontend | http://localhost:5173 | — |
| FastAPI docs | http://localhost:8000/docs | — |
| MinIO console | http://localhost:9101 | adpulse / adpulse123 |
| Airflow UI | http://localhost:8080 | admin / admin |
| Redis (host) | localhost:6380 | — |
| Kafka (host) | localhost:9092 | — |

> **Port notes:** Redis is mapped to **6380** (avoids conflicts with local Redis). MinIO S3 API is at **9100**, console at **9101**.

---

## 4. Connecting Twitter / X

### Step 1 — Create a Twitter Developer App

1. Go to [developer.twitter.com](https://developer.twitter.com) → **Projects & Apps → Create App**
2. Enable **OAuth 2.0** with **PKCE**
3. Set the callback URL:
   ```
   http://localhost:8000/api/v1/auth/twitter/callback
   ```
4. Set app permissions to: **Read and Write**
5. Copy **Client ID** and **Client Secret**

### Step 2 — Add to `backend/.env`

```env
TWITTER_CLIENT_ID=your_client_id
TWITTER_CLIENT_SECRET=your_client_secret
```

### Step 3 — Connect from the UI

1. Go to **Ad Studio** or **Settings → Integrations**
2. Click **Connect X / Twitter**
3. You are redirected to Twitter's OAuth consent screen
4. Authorize AdPulse
5. Twitter redirects back to `/dashboard/ads?connected=twitter`
6. A success banner confirms the connection

### What happens under the hood

```
Frontend → GET /api/v1/auth/twitter/authorize?store_id=...&user_id=...
         ← { auth_url: "https://twitter.com/i/oauth2/authorize?..." }

Browser → Redirects user to Twitter OAuth consent

Twitter → GET /api/v1/auth/twitter/callback?code=...&state=...
         ← Exchanges code for tokens (PKCE)
         ← Encrypts tokens with AES-256
         ← Stores in Supabase social_accounts table
         ← Redirects to http://localhost:5173/dashboard/ads?connected=twitter
```

### After connecting

- **Ad Studio**: Publish generated variants directly to X/Twitter
- **X Analytics**: Analyze any term/hashtag/user using your credentials
- Tokens auto-refresh (if `offline.access` scope granted)

---

## 5. Connecting Razorpay (Billing)

### Step 1 — Create Razorpay account

1. Sign up at [razorpay.com](https://razorpay.com)
2. Go to **Settings → API Keys** → Generate test keys
3. Go to **Subscriptions → Plans** → Create a plan:
   - Amount: `299900` (₹2,999 in paise)
   - Period: `monthly`
   - Copy the **Plan ID** (e.g. `plan_XXXXXXXX`)

### Step 2 — Add keys

```env
# backend/.env
RAZORPAY_KEY_ID=rzp_test_XXXXXXXXXX
RAZORPAY_KEY_SECRET=XXXXXXXXXXXXXXXXXX
RAZORPAY_PRO_PLAN_ID=plan_XXXXXXXXXX
```

```env
# adpulse-webapp/.env.local
VITE_RAZORPAY_KEY_ID=rzp_test_XXXXXXXXXX
```

### Step 3 — Test payment flow

1. Go to **Billing** page
2. Click **Upgrade to Pro**
3. Razorpay modal appears — use test card: `4111 1111 1111 1111`, any future expiry, any CVV

> In `USE_MOCK_DATA=true` mode, clicking Upgrade creates a mock subscription ID without opening Razorpay. Set `USE_MOCK_DATA=false` for the real checkout flow.

---

## 6. Supabase Database Setup

### Required tables

Run these in the **Supabase SQL editor** (`supabase.com → your project → SQL Editor`):

```sql
-- Social accounts (OAuth tokens, AES-256 encrypted)
create table social_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  store_id uuid,
  platform text not null,             -- 'twitter' | 'instagram' | 'facebook'
  platform_user_id text,
  platform_username text,
  access_token_encrypted text,
  refresh_token_encrypted text,
  is_active boolean default true,
  last_sync_at timestamptz,
  created_at timestamptz default now(),
  unique(user_id, platform, platform_user_id)
);

-- Knowledge chunks (pgvector, 768-dim)
create extension if not exists vector;
create table knowledge_chunks (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null,
  product_id uuid,
  doc_id uuid,
  doc_type text,
  chunk_text text not null,
  embedding vector(768),
  metadata jsonb,
  created_at timestamptz default now()
);

-- Ingested documents
create table ingested_documents (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null,
  product_id uuid,
  filename text,
  doc_type text,
  status text default 'processing',   -- processing | done | failed
  chunk_count int default 0,
  entities_preview jsonb,
  created_at timestamptz default now()
);

-- Gallery items (AI-generated images)
create table gallery_items (
  id uuid primary key default gen_random_uuid(),
  market_id text,
  store_id uuid,
  image_url text,
  headline text,
  label text,
  tags text[],
  source text default 'imagen',       -- imagen | pillow | canvas | mock
  created_at timestamptz default now()
);

-- Products
create table products (
  id uuid primary key default gen_random_uuid(),
  store_id uuid,
  name text,
  title text,
  description text,
  price numeric,
  inventory_count int,
  category text,
  tone text default 'emerald',
  ctr numeric,
  ad_spend numeric,
  created_at timestamptz default now()
);
```

### pgvector RPC for knowledge base search

```sql
create or replace function match_knowledge_chunks(
  query_embedding vector(768),
  store_id_filter uuid,
  match_count int default 10
) returns table (
  id uuid, chunk_text text, metadata jsonb, similarity float
) language sql stable as $$
  select id, chunk_text, metadata,
         1 - (embedding <=> query_embedding) as similarity
  from knowledge_chunks
  where store_id = store_id_filter
  order by embedding <=> query_embedding
  limit match_count;
$$;
```

---

## 7. Page-by-Page Feature Reference

| Page | Path | Key Features | Backend Endpoint |
|------|------|-------------|-----------------|
| Overview | `/dashboard` | KPI cards, recent creatives, quick actions | `/analytics`, `/gallery` |
| Ad Workflow | `/dashboard/workflow` | Step-by-step AI ad creation flow | `/workflow/sessions` |
| Knowledge Base | `/dashboard/ingestion` | Upload PDFs/images/URLs, vector indexing | `/ingestion/upload`, `/ingestion/text` |
| Templates | `/dashboard/templates` | AI-generated ad templates from KB | `/templates/generate` |
| Campaigns | `/dashboard/campaigns` | Create & track campaigns | `/campaigns` |
| **Ad Studio** | `/dashboard/ads` | Generate variants, platform previews, **publish to X** | `/ads/generate`, `/ads/publish` |
| Gallery | `/dashboard/gallery` | AI image generation (Gemini Imagen), canvas link | `/gallery/generate` |
| Canvas | `/dashboard/canvas` | HTML5 canvas editor, text/draw/filter/save | `/gallery/save-canvas` |
| Products | `/dashboard/products` | Product catalog, AI ad quick-launch | `/products` |
| Analytics | `/dashboard/analytics` | Multi-platform KPIs, sentiment gauge | `/analytics` |
| **X Analytics** | `/dashboard/twitter_analytics` | **Real-time Twitter sentiment + engagement AI** | `/twitter/analyze` |
| CRM / Leads | `/dashboard/crm` | Drag-and-drop Kanban, lead scoring | `/crm/leads` |
| Pipeline | `/dashboard/pipeline` | Kafka/Airflow health, event log | `/pipeline` |
| Billing | `/dashboard/billing` | **Razorpay subscriptions**, plan management | `/payments/create-subscription` |
| Settings | `/dashboard/settings` | **OAuth integrations**, profile, team, infra | `/auth/twitter/authorize` |

---

## 8. Architecture Overview

```
┌─────────────────────────────────────────────────────────────┐
│                    Browser (Vite + React)                     │
│  TanStack Router · React Query · Clerk Auth · Recharts       │
└─────────────────────┬───────────────────────────────────────┘
                      │ /api/v1/* (proxy in dev)
┌─────────────────────▼───────────────────────────────────────┐
│                   FastAPI Backend                             │
│  Auth · Ads · Gallery · Ingestion · Templates · Workflow      │
│  Twitter · CRM · Analytics · Payments · Pipeline             │
└──┬──────────┬──────────┬──────────┬──────────┬─────────────┘
   │          │          │          │          │
   ▼          ▼          ▼          ▼          ▼
Supabase   Redis      Kafka      Gemini    Razorpay
(Postgres  (cache     (events)   (AI)      (billing)
 pgvector) & queue)
              │          │
              ▼          ▼
           Celery     Airflow
           (async    (scheduled
            tasks)    pipelines)
                         │
                         ▼
                    Twitter API v2
                    (analytics scraping)
```

### Data flow — Knowledge Base → Ad Generation

```
1. Upload PDF/URL → /ingestion/upload
2. Gemini extracts text → chunks (512 tokens, 64 overlap)
3. text-embedding-004 embeds chunks (768-dim)
4. Stored in Supabase knowledge_chunks (pgvector)
5. Redis manifest updated (7-day TTL)
6. Kafka publishes ingestion.events
7. Airflow ingestion_events_dag: refresh manifests + trigger scoring

8. Ad Studio: "Use Knowledge Base" toggle
9. match_knowledge_chunks RPC → top-10 relevant chunks
10. Gemini builds brand-aware ad copy from context
11. Predicted CTR scored by ML model
12. Variants displayed with character count per platform
13. Publish → Twitter API v2 (OAuth 2.0 PKCE)
```

---

## 9. Troubleshooting

### Backend won't start

```powershell
cd backend
uv sync                    # Install missing packages
uv run python -c "from app.main import app; print('OK')"
```

### Redis port conflict (6379 in use)

The docker-compose maps Redis to **host port 6380**. If running Redis locally:
```powershell
# Check what's on 6379
netstat -ano | findstr :6379
# Use port 6380 for the Docker Redis
redis-cli -p 6380 ping    # Should return PONG
```

### MinIO port conflict (9000 in use)

MinIO is mapped to **host port 9100** (S3 API) and **9101** (console). If another service uses 9100:
```yaml
# infra/docker-compose.yml → change minio ports:
ports:
  - "9200:9000"
  - "9201:9001"
```
Then update `MINIO_ENDPOINT` in the api service environment.

### Twitter OAuth fails — "Invalid OAuth state"

The PKCE `state` is stored in-memory (`pkce_store`). If the backend restarts between the authorize and callback calls, the state is lost. **Fix:** Restart the backend and try again. In production, use Redis to persist state.

### Gemini API errors

```env
# backend/.env
GEMINI_API_KEY=AIzaSy...    # Get from console.cloud.google.com
```
Ensure the **Generative Language API** is enabled in your Google Cloud project.

### Mock mode — why is no data showing?

When `USE_MOCK_DATA=true`, all API endpoints return hardcoded demo data. To see real data:
1. Set up Supabase tables (Section 6)
2. Set `USE_MOCK_DATA=false` in `backend/.env`
3. Restart the backend

### TypeScript errors in routeTree.gen.ts

This file is auto-generated. Run the dev server once to regenerate it:
```powershell
cd adpulse-webapp
bun run dev    # Router auto-generates routeTree.gen.ts on startup
```

### Airflow DAGs not appearing

```powershell
cd infra
docker compose exec airflow-webserver airflow dags list
# If dags folder isn't mounted, check volumes in docker-compose.yml
```

---

## Quick Reference — Common Commands

```powershell
# Start infra
cd infra && docker compose up -d redis zookeeper kafka kafka-init minio

# Backend (dev)
cd backend && uv run uvicorn app.main:app --reload --port 8000

# Frontend (dev)
cd adpulse-webapp && bun run dev

# Check backend health
curl http://localhost:8000/api/v1/health/detailed

# Kafka topics list
docker compose exec kafka kafka-topics --list --bootstrap-server kafka:29092

# MinIO bucket create (first time)
docker compose exec minio mc alias set local http://localhost:9000 adpulse adpulse123
docker compose exec minio mc mb local/adpulse

# Redis CLI (via Docker)
docker compose exec redis redis-cli ping

# Run TypeScript check
cd adpulse-webapp && bun run tsc --noEmit
```

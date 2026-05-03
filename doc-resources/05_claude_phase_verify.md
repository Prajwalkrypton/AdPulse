# AdPulse — Claude Code Master Prompt (Refined)

---

## CONTEXT

Read ALL files in `claude_resources/` before doing anything:
- `01_project_overview_and_phases.md`
- `02_architecture_blueprint_setup.md`
- `03_lovable_ui_prompt.md`
- `04_claude_code_prerequisites.md`
- `05_claude_code_integration_prompt.md`

This is a Next.js 14 App Router project (TSX, TailwindCSS, shadcn/ui) generated via Lovable. The UI exists but has ZERO real data — all mock. It uses TanStack Query (React Query) for data fetching. The project needs real APIs, real integrations, and real infrastructure. Do NOT regenerate UI. Do NOT change styling, layouts, animations, or 3D elements. Only wire data.

---

## STEP 0: AUDIT THE EXISTING CODEBASE

Before writing ANY code:
1. Read every file in `src/` — understand the component tree, page structure, routing, TanStack Query usage, mock data locations
2. List every component that uses mock/hardcoded data
3. List every TanStack Query hook that exists (or needs to be created)
4. Identify the 3D model components (Three.js / React Three Fiber) — verify they render correctly; fix any import or dependency issues
5. Verify all chart components (Recharts) render — fix broken ones
6. Verify all Framer Motion animations work
7. Report what you found before proceeding

---

## STEP 1: FULL INFRASTRUCTURE SETUP (Not just scripts — actual setup instructions)

### 1.1 Docker & Docker Compose

Create `infra/docker-compose.yml` with:
- **PostgreSQL 16** (port 5432) — local dev DB mirroring Supabase schema
- **Redis 7** (port 6379) — caching, Celery broker, feature store
- **Kafka + Zookeeper** (Confluent images, Kafka on port 9092)
- **FastAPI** service (port 8000) with hot reload
- **Celery worker** service

Provide exact commands:
```
docker-compose up -d
```
And verification commands to confirm each service is running.

### 1.2 Apache Airflow — FULL SETUP (This is critical, not optional)

Airflow is needed for batch ETL, model retraining, and scheduled data sync. Provide COMPLETE instructions:

1. **Where to download:** https://airflow.apache.org/docs/apache-airflow/stable/installation/index.html
2. **How to install locally:**
   ```bash
   pip install apache-airflow==2.9.3 --constraint "https://raw.githubusercontent.com/apache/airflow/constraints-2.9.3/constraints-3.11.txt"
   ```
   OR add Airflow as a Docker service in docker-compose.yml (preferred):
   ```yaml
   airflow-webserver:
     image: apache/airflow:2.9.3
     ports:
       - "8080:8080"
     # ... full config with env vars, volumes, depends_on
   airflow-scheduler:
     image: apache/airflow:2.9.3
     # ... full config
   ```
3. **DAGs to create** in `infra/airflow/dags/`:
   - `engagement_sync_dag.py` — Hourly: pull engagement metrics from social APIs → Kafka → Supabase
   - `model_retrain_dag.py` — Weekly: retrain CTR + recommender models
   - `feature_refresh_dag.py` — Daily: recompute feature store values in Redis
   - `hubspot_sync_dag.py` — Every 6 hours: bidirectional CRM sync
4. **How to access Airflow UI:** http://localhost:8080 (default admin/admin)
5. **How to verify DAGs are loaded and trigger them manually**

### 1.3 Kafka — Topics and Consumers

Create `infra/kafka/create-topics.sh` with all topics from Doc 04. But also:
1. Provide the exact command to exec into the Kafka container and create topics
2. Provide a verification command to list topics
3. Create consumer worker scripts in `backend/app/workers/`:
   - `engagement_consumer.py`
   - `campaign_event_consumer.py`
   - `crm_sync_consumer.py`
   - `ad_generation_consumer.py`

### 1.4 Redis — Verify and Configure

1. Provide command to verify Redis is running: `docker exec -it redis redis-cli ping`
2. Set up key namespaces as documented in Doc 04 Section 8
3. Create `backend/app/db/redis_client.py` with typed helper methods for each key pattern

---

## STEP 2: ALL ENVIRONMENT FILES (Complete, not placeholder)

### 2.1 `frontend/.env.local`
Create with EVERY variable. For each one, add a comment with:
- What service to go to
- Exact URL to get the key
- What to click/select

Example:
```env
# Clerk: Go to https://dashboard.clerk.com → Select your app → API Keys
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_REPLACE_ME
CLERK_SECRET_KEY=sk_test_REPLACE_ME
```

Do this for: Clerk, Supabase, Razorpay (public key), FastAPI URL, App URL.

### 2.2 `backend/.env`
Same level of detail for: Supabase, Redis, Kafka, Gemini, Groq, Anthropic, Twitter/X (ALL 5 keys), Facebook (2 keys), Instagram (2 keys), HubSpot, Razorpay, Clerk, API service key.

For EACH API key, include:
- The exact URL to get it
- Which dashboard/page to navigate to
- What scopes/permissions to enable
- Any gotchas (e.g., "Twitter requires Elevated access — apply at developer.x.com/en/portal/petition/essential/basic-info")

---

## STEP 3: BACKEND (FastAPI) — COMPLETE BUILD

### 3.1 Project Structure
Create the full backend as specified in Doc 02 Section 4. Every file, every router, every service.

### 3.2 API Verification
For each router, implement the endpoints AND create a corresponding test script or curl command I can run to verify it works. Example:
```bash
# Test campaigns endpoint
curl -X POST http://localhost:8000/api/v1/campaigns \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{"name": "Test Campaign", "objective": "awareness", "platforms": ["instagram"]}'
```

### 3.3 Third-Party API Integration — REAL, NOT MOCK

For each integration, implement the actual SDK/API calls:

**Gemini API (`backend/app/services/gemini_service.py`):**
- Install: `pip install google-generativeai`
- Use `gemini-2.0-flash` model for text, `imagen-3` for images
- Implement: generate_ad_copy, generate_ad_image, generate_voiceover
- Include retry logic with exponential backoff
- Rate limit handling (60 RPM for free tier)

**Groq (`backend/app/services/groq_service.py`):**
- Install: `pip install groq`
- Use for fast inference: chat completion, quick analysis
- Model: `llama-3.1-70b-versatile`

**Twitter/X (`backend/app/services/social/twitter.py`):**
- Install: `pip install tweepy`
- OAuth 2.0 with PKCE flow
- Endpoints: create_tweet, get_tweet_metrics, get_user_metrics
- Rate limit: respect 300 tweets/3hr, use `tweepy.Client` with wait_on_rate_limit=True

**Facebook/Instagram (`backend/app/services/social/facebook.py` and `instagram.py`):**
- Install: `pip install facebook-sdk` or use `httpx` directly with Graph API
- Facebook: create_page_post, get_post_insights, create_ad_campaign
- Instagram: publish_media, get_media_insights
- Token refresh logic (60-day long-lived tokens)

**HubSpot (`backend/app/services/hubspot_service.py`):**
- Install: `pip install hubspot-api-client`
- Operations: create_contact, update_contact, create_deal, update_deal_stage, search_contacts
- Map AdPulse leads ↔ HubSpot contacts
- Custom properties: adpulse_lead_score, adpulse_source_campaign

**Razorpay (`backend/app/services/razorpay_service.py`):**
- Install: `pip install razorpay`
- Operations: create_subscription, verify_payment_signature, fetch_subscription
- Webhook signature verification

**Clerk (verification in FastAPI):**
- Verify Clerk JWT tokens on incoming requests from Next.js BFF
- Extract user_id from token for Supabase queries

---

## STEP 4: FRONTEND API LAYER (TanStack Query — REAL DATA)

### 4.1 API Client (`src/lib/api.ts`)
Create a typed fetch wrapper that:
- Reads `NEXT_PUBLIC_API_URL` for FastAPI base URL
- For browser calls: routes through Next.js API routes (`/api/*`)
- Attaches Clerk session token via `useAuth()` hook
- Handles 401 (redirect to sign-in), 429 (rate limit toast), 500 (error toast)
- Returns typed responses matching Pydantic schemas

### 4.2 TanStack Query Hooks (`src/hooks/`)
Create or modify hooks to use real API calls. Each hook should:
- Use `useQuery` for reads, `useMutation` for writes
- Include proper `queryKey` for cache invalidation
- Set appropriate `staleTime` and `gcTime`
- Handle loading, error, and empty states
- Example:

```typescript
// src/hooks/useCampaigns.ts
export function useCampaigns(storeId: string) {
  return useQuery({
    queryKey: ['campaigns', storeId],
    queryFn: () => api.get(`/api/v1/campaigns?store_id=${storeId}`),
    staleTime: 30_000,
  });
}

export function useCreateCampaign() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateCampaignInput) => api.post('/api/v1/campaigns', data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['campaigns'] }),
  });
}
```

Create hooks for: campaigns, analytics, products, ads/generation, recommendations, leads/CRM, pipeline status, subscriptions/billing, social accounts.

### 4.3 Next.js API Routes (BFF Layer — `src/app/api/`)
Create proxy routes that forward to FastAPI:
```
/api/campaigns/* → FastAPI /api/v1/campaigns/*
/api/ads/* → FastAPI /api/v1/ads/*
/api/analytics/* → FastAPI /api/v1/analytics/*
/api/crm/* → FastAPI /api/v1/crm/*
/api/products/* → FastAPI /api/v1/products/*
/api/recommendations/* → FastAPI /api/v1/recommendations/*
/api/pipeline/* → FastAPI /api/v1/pipeline/*
/api/payments/* → FastAPI /api/v1/payments/*
```

Each route: validate Clerk session → forward with service key → return response.

Webhook routes (no auth):
```
/api/webhooks/clerk → Clerk user sync
/api/webhooks/razorpay → Payment events
/api/webhooks/social → Social platform callbacks
```

### 4.4 Replace Mock Data in Components
Go through every component file that has hardcoded arrays/objects of data. Replace with the TanStack hooks. Do NOT change JSX structure, className, or styling. Only change the data source.

---

## STEP 5: VERIFY EVERYTHING WORKS

After all changes, provide me:

### 5.1 Startup Sequence (exact commands, in order)
```
1. docker-compose up -d                    # Start Postgres, Redis, Kafka, Zookeeper
2. docker exec kafka /scripts/create-topics.sh   # Create Kafka topics
3. [Airflow startup command]               # Start Airflow webserver + scheduler
4. cd backend && uvicorn app.main:app --reload --port 8000  # Start FastAPI
5. cd backend && celery -A app.celery_app worker --loglevel=info  # Start Celery
6. cd frontend && npm run dev              # Start Next.js on port 3000
7. ngrok http 3000                         # For webhook testing
```

### 5.2 Verification Checklist
For EACH integration, give me a specific test I can run:
- [ ] Clerk: "Go to localhost:3000/sign-up, create account, check Supabase users table"
- [ ] Supabase: "Run `SELECT * FROM users` in Supabase SQL Editor — should show your new user"
- [ ] Gemini: "Go to Ad Studio, select any product, click Generate — should return real ad copy"
- [ ] Twitter: "Go to Settings → Connect X — should redirect to Twitter OAuth"
- [ ] Facebook: "Go to Settings → Connect Facebook — should redirect to Facebook Login"
- [ ] HubSpot: "Go to CRM → Sync with HubSpot — should show contacts from HubSpot"
- [ ] Razorpay: "Go to Settings → Billing → Upgrade to Pro — Razorpay checkout should open"
- [ ] Kafka: "Run `docker exec kafka kafka-topics --list` — should show all 6 topics"
- [ ] Redis: "Run `docker exec redis redis-cli ping` — should return PONG"
- [ ] Airflow: "Go to localhost:8080 — should show DAG list with 4 DAGs"
- [ ] Charts: "Dashboard overview should show animated Recharts with data from Supabase"
- [ ] 3D: "Landing page hero should show rotating Three.js neural network visualization"

### 5.3 Common Issues & Fixes
List the top 10 issues that might occur and how to fix them (CORS errors, Docker port conflicts, missing env vars, OAuth redirect mismatches, etc.)

---

## ABSOLUTE RULES

1. **DO NOT regenerate UI** — only change data sources in existing components
2. **DO NOT change any className, styling, or TailwindCSS** — preserve the Lovable design exactly
3. **DO NOT use mock data anywhere** — every API call must hit a real endpoint (FastAPI or direct Supabase)
4. **ALL TypeScript** — no `any` types, proper interfaces for every API response
5. **ALL FastAPI endpoints under `/api/v1/`** — consistent routing
6. **ALL frontend API calls through Next.js BFF routes** — never call FastAPI from browser directly
7. **Token efficiency** — don't rewrite files that don't need changes; use targeted edits
8. **Every env var documented** — exact URL to get the key, what to click, what scopes to enable
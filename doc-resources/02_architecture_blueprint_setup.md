# AdPulse — Architecture Blueprint & Complete Setup Guide

---

## 1. Architecture Overview

AdPulse follows a **three-tier architecture** with clear separation:

```
┌─────────────────────────────────────────────────────────┐
│  FRONTEND (Next.js on Vercel)                           │
│  ├── App Router (TSX pages)                             │
│  ├── BFF API Routes (/api/*) — proxy to FastAPI         │
│  ├── Clerk Auth (client-side)                           │
│  └── Supabase Client (direct reads for real-time)       │
├─────────────────────────────────────────────────────────┤
│  MIDDLEWARE / GATEWAY                                    │
│  ├── Next.js API Routes — auth validation, rate limit   │
│  ├── Redis — caching, session, rate limiting             │
│  └── Clerk Webhook — user sync to Supabase               │
├─────────────────────────────────────────────────────────┤
│  BACKEND (FastAPI on Railway/Render/AWS)                 │
│  ├── REST API — campaigns, analytics, products, CRM     │
│  ├── Celery Workers — async jobs (ad gen, data sync)    │
│  ├── ML Services — CTR, recommender, sentiment          │
│  ├── Social Connectors — IG, FB, X API clients          │
│  └── Integration Services — HubSpot, Razorpay, Gemini  │
├─────────────────────────────────────────────────────────┤
│  DATA LAYER                                              │
│  ├── Supabase PostgreSQL — primary data store            │
│  ├── Redis — cache, feature store, pub/sub               │
│  ├── Kafka — event streaming (engagement pipeline)       │
│  ├── Supabase Storage — media (images, audio)            │
│  └── Airflow — batch ETL, model retraining               │
└─────────────────────────────────────────────────────────┘
```

---

## 2. Service Communication Map

```
Next.js Frontend
    │
    ├──[HTTPS]──► Clerk (Auth)
    ├──[HTTPS]──► Supabase (Direct reads, real-time subscriptions)
    │
    └──[/api/* BFF]──► FastAPI Backend
                          │
                          ├──► Supabase PostgreSQL (writes, complex queries)
                          ├──► Redis (cache lookups, feature store)
                          ├──► Celery + Redis (async task dispatch)
                          │       └──► Gemini API (ad generation)
                          │       └──► Social APIs (publish campaigns)
                          │       └──► HubSpot API (CRM sync)
                          │
                          ├──► Kafka (produce engagement events)
                          │       └──► Consumer Workers
                          │               └──► Feature Store (Redis)
                          │               └──► Supabase (persist metrics)
                          │
                          ├──► ML Inference Service
                          │       ├──► CTR Model (XGBoost)
                          │       ├──► Recommender (PyTorch)
                          │       └──► Sentiment (BERT)
                          │
                          └──► Razorpay (payment webhooks)
```

---

## 3. Supabase Database Schema (SQL)

```sql
-- ============================================
-- AdPulse Database Schema for Supabase
-- ============================================

-- Enable necessary extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================
-- USERS & AUTH (synced from Clerk)
-- ============================================
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    clerk_id TEXT UNIQUE NOT NULL,
    email TEXT UNIQUE NOT NULL,
    full_name TEXT,
    avatar_url TEXT,
    plan TEXT DEFAULT 'free' CHECK (plan IN ('free', 'pro', 'enterprise')),
    razorpay_customer_id TEXT,
    razorpay_subscription_id TEXT,
    onboarding_completed BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- STORES (Business profiles)
-- ============================================
CREATE TABLE stores (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    industry TEXT,
    description TEXT,
    brand_voice TEXT,
    timezone TEXT DEFAULT 'UTC',
    currency TEXT DEFAULT 'INR',
    logo_url TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- SOCIAL ACCOUNTS (OAuth linked)
-- ============================================
CREATE TABLE social_accounts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    store_id UUID REFERENCES stores(id) ON DELETE CASCADE,
    platform TEXT NOT NULL CHECK (platform IN ('instagram', 'facebook', 'twitter')),
    platform_user_id TEXT NOT NULL,
    platform_username TEXT,
    access_token_encrypted TEXT,
    refresh_token_encrypted TEXT,
    token_expires_at TIMESTAMPTZ,
    scopes TEXT[],
    last_sync_at TIMESTAMPTZ,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE (user_id, platform, platform_user_id)
);

-- ============================================
-- PRODUCTS
-- ============================================
CREATE TABLE products (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    store_id UUID REFERENCES stores(id) ON DELETE CASCADE,
    sku TEXT,
    title TEXT NOT NULL,
    description TEXT,
    category TEXT,
    price DECIMAL(12,2),
    inventory_count INTEGER DEFAULT 0,
    image_urls TEXT[],
    tags TEXT[],
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- SALES
-- ============================================
CREATE TABLE sales (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    product_id UUID REFERENCES products(id) ON DELETE CASCADE,
    store_id UUID REFERENCES stores(id) ON DELETE CASCADE,
    quantity INTEGER NOT NULL,
    amount DECIMAL(12,2) NOT NULL,
    sale_date DATE NOT NULL,
    source TEXT, -- 'manual', 'csv_import', 'shopify', etc.
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- CAMPAIGNS
-- ============================================
CREATE TABLE campaigns (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    store_id UUID REFERENCES stores(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    objective TEXT CHECK (objective IN ('awareness', 'engagement', 'conversion', 'traffic')),
    status TEXT DEFAULT 'draft' CHECK (status IN ('draft', 'scheduled', 'active', 'paused', 'completed', 'failed')),
    platforms TEXT[] NOT NULL, -- ['instagram', 'facebook', 'twitter']
    budget DECIMAL(12,2),
    spent DECIMAL(12,2) DEFAULT 0,
    start_date TIMESTAMPTZ,
    end_date TIMESTAMPTZ,
    target_audience JSONB, -- { age_range, locations, interests, etc. }
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- CAMPAIGN VARIANTS (A/B testing)
-- ============================================
CREATE TABLE campaign_variants (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    campaign_id UUID REFERENCES campaigns(id) ON DELETE CASCADE,
    variant_label TEXT NOT NULL, -- 'A', 'B', 'C'
    ad_copy TEXT NOT NULL,
    headline TEXT,
    cta_text TEXT,
    image_url TEXT,
    voiceover_url TEXT,
    platform_post_ids JSONB, -- { instagram: 'post_123', facebook: 'post_456' }
    predicted_ctr DECIMAL(6,4),
    actual_ctr DECIMAL(6,4),
    impressions INTEGER DEFAULT 0,
    clicks INTEGER DEFAULT 0,
    conversions INTEGER DEFAULT 0,
    is_winner BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- POSTS (published content)
-- ============================================
CREATE TABLE posts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    account_id UUID REFERENCES social_accounts(id) ON DELETE CASCADE,
    campaign_variant_id UUID REFERENCES campaign_variants(id),
    platform_post_id TEXT NOT NULL,
    content TEXT,
    image_url TEXT,
    posted_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- ENGAGEMENTS (metrics per post)
-- ============================================
CREATE TABLE engagements (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    post_id UUID REFERENCES posts(id) ON DELETE CASCADE,
    likes INTEGER DEFAULT 0,
    comments INTEGER DEFAULT 0,
    shares INTEGER DEFAULT 0,
    impressions INTEGER DEFAULT 0,
    clicks INTEGER DEFAULT 0,
    reach INTEGER DEFAULT 0,
    saves INTEGER DEFAULT 0,
    sentiment_score DECIMAL(4,3), -- -1.0 to 1.0
    fetched_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- RECOMMENDATIONS (ML-generated)
-- ============================================
CREATE TABLE recommendations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    store_id UUID REFERENCES stores(id) ON DELETE CASCADE,
    rec_type TEXT CHECK (rec_type IN ('product', 'audience', 'timing', 'budget', 'creative')),
    product_id UUID REFERENCES products(id),
    payload JSONB NOT NULL, -- flexible structure per rec_type
    confidence_score DECIMAL(4,3),
    explanation TEXT,
    is_accepted BOOLEAN,
    generated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- LEADS (CRM)
-- ============================================
CREATE TABLE leads (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    store_id UUID REFERENCES stores(id) ON DELETE CASCADE,
    campaign_id UUID REFERENCES campaigns(id),
    name TEXT,
    email TEXT,
    phone TEXT,
    source_platform TEXT,
    lifecycle_stage TEXT DEFAULT 'new' CHECK (lifecycle_stage IN ('new', 'contacted', 'qualified', 'proposal', 'won', 'lost')),
    lead_score INTEGER DEFAULT 0,
    hubspot_contact_id TEXT,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- PIPELINE EVENTS (Kafka event log)
-- ============================================
CREATE TABLE pipeline_events (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    event_type TEXT NOT NULL, -- 'engagement_sync', 'model_retrain', 'campaign_publish', etc.
    status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'completed', 'failed')),
    payload JSONB,
    error_message TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    completed_at TIMESTAMPTZ
);

-- ============================================
-- SUBSCRIPTIONS (Razorpay)
-- ============================================
CREATE TABLE subscriptions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    razorpay_subscription_id TEXT UNIQUE,
    plan TEXT NOT NULL,
    status TEXT DEFAULT 'created' CHECK (status IN ('created', 'authenticated', 'active', 'paused', 'cancelled', 'expired')),
    current_period_start TIMESTAMPTZ,
    current_period_end TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- INDEXES
-- ============================================
CREATE INDEX idx_social_accounts_user ON social_accounts(user_id);
CREATE INDEX idx_products_store ON products(store_id);
CREATE INDEX idx_sales_product_date ON sales(product_id, sale_date);
CREATE INDEX idx_campaigns_store_status ON campaigns(store_id, status);
CREATE INDEX idx_engagements_post ON engagements(post_id);
CREATE INDEX idx_leads_store_stage ON leads(store_id, lifecycle_stage);
CREATE INDEX idx_pipeline_events_type ON pipeline_events(event_type, status);
CREATE INDEX idx_recommendations_store ON recommendations(store_id, rec_type);

-- ============================================
-- ROW LEVEL SECURITY
-- ============================================
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE stores ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE leads ENABLE ROW LEVEL SECURITY;

-- Policies (users can only access their own data)
CREATE POLICY "Users can view own data" ON users FOR SELECT USING (clerk_id = auth.jwt()->>'sub');
CREATE POLICY "Users can update own data" ON users FOR UPDATE USING (clerk_id = auth.jwt()->>'sub');
```

---

## 4. FastAPI Backend Structure

### 4.1 — Main Application Entry (`backend/app/main.py`)

```python
# Key configuration points:
# - CORS origins: ["http://localhost:3000", "https://your-domain.com"]
# - Middleware: rate limiting, request logging, error handling
# - Router mounts: /api/v1/auth, /api/v1/campaigns, /api/v1/analytics, etc.
# - Startup events: Redis connection, Kafka producer init, ML model loading
# - Shutdown events: graceful cleanup
```

### 4.2 — Router Organization

```
backend/app/routers/
├── auth.py              # POST /auth/social-link (OAuth flow start/callback)
│                        # GET  /auth/social-accounts (list linked accounts)
│                        # DELETE /auth/social-accounts/{id}
│
├── campaigns.py         # POST /campaigns (create campaign)
│                        # GET  /campaigns (list with filters)
│                        # GET  /campaigns/{id} (detail + variants)
│                        # PUT  /campaigns/{id} (update)
│                        # POST /campaigns/{id}/publish (push to platforms)
│                        # POST /campaigns/{id}/pause
│
├── ads.py               # POST /ads/generate (Gemini ad generation)
│                        # POST /ads/generate-voiceover
│                        # GET  /ads/variants/{campaign_id}
│                        # POST /ads/preview (platform-specific preview)
│
├── products.py          # CRUD + POST /products/import-csv
│
├── analytics.py         # GET /analytics/overview (KPIs)
│                        # GET /analytics/campaign/{id}
│                        # GET /analytics/engagement-trends
│                        # GET /analytics/audience-segments
│
├── recommendations.py   # GET /recommendations/{store_id}
│                        # POST /recommendations/{id}/accept
│
├── crm.py               # GET  /crm/leads
│                        # POST /crm/leads (manual add)
│                        # POST /crm/hubspot/sync
│                        # GET  /crm/hubspot/contacts
│
├── payments.py          # POST /payments/create-subscription
│                        # POST /payments/webhook (Razorpay)
│                        # GET  /payments/status
│
└── pipeline.py          # GET /pipeline/status
                         # GET /pipeline/events
                         # POST /pipeline/trigger-sync
```

### 4.3 — Service Layer

```
backend/app/services/
├── gemini_service.py       # Gemini API: text gen, image gen, voiceover
│   ├── generate_ad_copy(product, brand_voice, platform, tone)
│   ├── generate_ad_image(product, style, dimensions)
│   └── generate_voiceover(script, voice_config)
│
├── groq_service.py         # Groq: fast inference for real-time features
│   ├── quick_analysis(text)
│   └── chat_response(messages)
│
├── social/
│   ├── base.py             # Abstract social connector
│   ├── instagram.py        # Instagram Graph API
│   │   ├── publish_post(account, content, media)
│   │   ├── fetch_insights(post_id)
│   │   └── fetch_audience(account)
│   ├── facebook.py         # Facebook Marketing API
│   │   ├── create_ad_campaign(account, config)
│   │   ├── fetch_ad_insights(campaign_id)
│   │   └── fetch_page_metrics(page_id)
│   └── twitter.py          # X API v2
│       ├── create_tweet(account, content, media_ids)
│       ├── fetch_tweet_metrics(tweet_id)
│       └── fetch_user_metrics(user_id)
│
├── hubspot_service.py      # HubSpot CRM API
│   ├── sync_contacts(store_id)
│   ├── create_contact(lead_data)
│   ├── update_deal_stage(deal_id, stage)
│   └── fetch_pipeline(pipeline_id)
│
├── razorpay_service.py     # Razorpay Payments
│   ├── create_subscription(user, plan)
│   ├── verify_payment(payment_id, signature)
│   └── handle_webhook(event)
│
└── kafka_service.py        # Kafka Producer/Consumer
    ├── produce_event(topic, event)
    └── start_consumer(topic, handler)
```

---

## 5. Next.js Frontend — API Route Layer (BFF)

The Next.js API routes act as a Backend-for-Frontend proxy:

```
frontend/src/app/api/
├── campaigns/
│   ├── route.ts            # GET (list), POST (create) → proxy to FastAPI
│   └── [id]/
│       ├── route.ts        # GET, PUT, DELETE
│       └── publish/route.ts
│
├── ads/
│   ├── generate/route.ts   # POST → FastAPI /ads/generate
│   └── preview/route.ts
│
├── analytics/
│   └── route.ts            # GET → FastAPI with Redis caching
│
├── webhooks/
│   ├── clerk/route.ts      # Clerk user sync → Supabase
│   ├── razorpay/route.ts   # Payment events
│   └── social/route.ts     # Social platform callbacks
│
├── crm/
│   └── route.ts
│
└── payments/
    └── route.ts
```

**Important pattern:** Next.js API routes validate the Clerk session token, then forward to FastAPI with a service-to-service API key. This keeps auth at the edge and lets FastAPI focus on business logic.

---

## 6. Docker Compose — Local Development

```yaml
# docker-compose.yml
version: '3.9'

services:
  # FastAPI Backend
  api:
    build: ./backend
    ports:
      - "8000:8000"
    environment:
      - DATABASE_URL=postgresql://postgres:postgres@db:5432/adpulse
      - REDIS_URL=redis://redis:6379/0
      - KAFKA_BOOTSTRAP_SERVERS=kafka:9092
      - GEMINI_API_KEY=${GEMINI_API_KEY}
      - GROQ_API_KEY=${GROQ_API_KEY}
      - HUBSPOT_API_KEY=${HUBSPOT_API_KEY}
      - RAZORPAY_KEY_ID=${RAZORPAY_KEY_ID}
      - RAZORPAY_KEY_SECRET=${RAZORPAY_KEY_SECRET}
      - CLERK_SECRET_KEY=${CLERK_SECRET_KEY}
      - TWITTER_BEARER_TOKEN=${TWITTER_BEARER_TOKEN}
      - TWITTER_API_KEY=${TWITTER_API_KEY}
      - TWITTER_API_SECRET=${TWITTER_API_SECRET}
      - FACEBOOK_APP_ID=${FACEBOOK_APP_ID}
      - FACEBOOK_APP_SECRET=${FACEBOOK_APP_SECRET}
      - INSTAGRAM_APP_ID=${INSTAGRAM_APP_ID}
      - INSTAGRAM_APP_SECRET=${INSTAGRAM_APP_SECRET}
    depends_on:
      - db
      - redis
      - kafka
    volumes:
      - ./backend:/app

  # Celery Worker
  celery-worker:
    build: ./backend
    command: celery -A app.celery_app worker --loglevel=info
    environment:
      - REDIS_URL=redis://redis:6379/0
      - DATABASE_URL=postgresql://postgres:postgres@db:5432/adpulse
    depends_on:
      - redis
      - db

  # PostgreSQL (local dev — Supabase in prod)
  db:
    image: postgres:16
    ports:
      - "5432:5432"
    environment:
      POSTGRES_DB: adpulse
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: postgres
    volumes:
      - pgdata:/var/lib/postgresql/data
      - ./infra/supabase/migrations:/docker-entrypoint-initdb.d

  # Redis
  redis:
    image: redis:7-alpine
    ports:
      - "6379:6379"

  # Kafka + Zookeeper
  zookeeper:
    image: confluentinc/cp-zookeeper:7.5.0
    environment:
      ZOOKEEPER_CLIENT_PORT: 2181

  kafka:
    image: confluentinc/cp-kafka:7.5.0
    ports:
      - "9092:9092"
    environment:
      KAFKA_BROKER_ID: 1
      KAFKA_ZOOKEEPER_CONNECT: zookeeper:2181
      KAFKA_ADVERTISED_LISTENERS: PLAINTEXT://kafka:9092
      KAFKA_OFFSETS_TOPIC_REPLICATION_FACTOR: 1
    depends_on:
      - zookeeper

volumes:
  pgdata:
```

---

## 7. Environment Variables

### Next.js `.env.local`
```env
# Clerk
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...
CLERK_SECRET_KEY=sk_test_...
NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in
NEXT_PUBLIC_CLERK_SIGN_UP_URL=/sign-up
NEXT_PUBLIC_CLERK_AFTER_SIGN_IN_URL=/dashboard
NEXT_PUBLIC_CLERK_AFTER_SIGN_UP_URL=/onboarding

# Supabase
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
SUPABASE_SERVICE_ROLE_KEY=eyJ...

# FastAPI Backend
NEXT_PUBLIC_API_URL=http://localhost:8000
API_SERVICE_KEY=your-service-to-service-key

# Razorpay
NEXT_PUBLIC_RAZORPAY_KEY_ID=rzp_test_...
RAZORPAY_KEY_SECRET=...

# Misc
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

### FastAPI `.env`
```env
# Database
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/adpulse
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=eyJ...

# Redis
REDIS_URL=redis://localhost:6379/0

# Kafka
KAFKA_BOOTSTRAP_SERVERS=localhost:9092

# AI/ML
GEMINI_API_KEY=...
GROQ_API_KEY=...
ANTHROPIC_API_KEY=...

# Social APIs
TWITTER_BEARER_TOKEN=...
TWITTER_API_KEY=...
TWITTER_API_SECRET=...
TWITTER_ACCESS_TOKEN=...
TWITTER_ACCESS_TOKEN_SECRET=...
FACEBOOK_APP_ID=...
FACEBOOK_APP_SECRET=...
INSTAGRAM_APP_ID=...
INSTAGRAM_APP_SECRET=...

# HubSpot
HUBSPOT_API_KEY=...
HUBSPOT_CLIENT_ID=...
HUBSPOT_CLIENT_SECRET=...

# Razorpay
RAZORPAY_KEY_ID=rzp_test_...
RAZORPAY_KEY_SECRET=...

# Auth
CLERK_SECRET_KEY=sk_test_...
API_SERVICE_KEY=your-service-to-service-key

# App
ENV=development
DEBUG=true
CORS_ORIGINS=["http://localhost:3000"]
```

---

## 8. Kafka Topics & Event Schema

```
Topics:
├── engagement.raw          # Raw engagement data from social APIs
├── engagement.processed    # Processed features for model input
├── campaign.events         # Campaign lifecycle events (created, published, paused, completed)
├── model.triggers          # Triggers for model retraining
├── ad.generation           # Ad generation job queue
└── crm.sync                # CRM sync events (HubSpot)
```

**Event schema example (engagement.raw):**
```json
{
  "event_id": "uuid",
  "event_type": "engagement_update",
  "timestamp": "2025-01-15T10:30:00Z",
  "post_id": "uuid",
  "platform": "instagram",
  "metrics": {
    "likes": 142,
    "comments": 23,
    "shares": 8,
    "impressions": 5420
  }
}
```

---

## 9. Setup Guide — Step by Step

### Step 1: Prerequisites
```bash
# Required software
node >= 18.x
python >= 3.11
docker & docker-compose
git
```

### Step 2: External Service Setup
1. **Clerk** — Create project at clerk.com, get publishable + secret keys
2. **Supabase** — Create project at supabase.com, run the SQL schema above in SQL Editor
3. **Razorpay** — Create account at razorpay.com (use test mode), get key ID + secret
4. **Gemini** — Get API key from ai.google.dev
5. **Groq** — Get API key from console.groq.com
6. **Twitter/X** — Apply for developer account at developer.x.com, create app, get OAuth 2.0 keys
7. **Facebook/Instagram** — Create app at developers.facebook.com, get Graph API access
8. **HubSpot** — Create developer account at developers.hubspot.com, create private app

### Step 3: Generate UI via Lovable
- Use the prompt from Document 03
- Download/export the generated Next.js project
- This becomes the `frontend/` directory

### Step 4: Initialize Backend
```bash
mkdir -p backend/app/{routers,services,ml,models,db,utils}
cd backend
python -m venv venv
source venv/bin/activate
pip install fastapi uvicorn python-dotenv supabase redis celery kafka-python httpx pydantic
pip install google-generativeai groq anthropic
pip install torch xgboost scikit-learn prophet transformers
pip install razorpay hubspot-api-client tweepy
```

### Step 5: Start Infrastructure
```bash
docker-compose up -d db redis zookeeper kafka
```

### Step 6: Run Database Migrations
```bash
# Either run SQL in Supabase dashboard, or:
psql -h localhost -U postgres -d adpulse -f infra/supabase/migrations/001_initial_schema.sql
```

### Step 7: Start Development Servers
```bash
# Terminal 1: FastAPI
cd backend && uvicorn app.main:app --reload --port 8000

# Terminal 2: Celery
cd backend && celery -A app.celery_app worker --loglevel=info

# Terminal 3: Next.js
cd frontend && npm run dev
```

### Step 8: Configure Clerk Webhook
- In Clerk dashboard → Webhooks → Add endpoint: `https://your-domain/api/webhooks/clerk`
- Select events: `user.created`, `user.updated`, `user.deleted`
- For local dev, use ngrok: `ngrok http 3000`

---

## 10. Supabase Storage Buckets

```sql
-- Create storage buckets in Supabase dashboard or via API:
-- 1. 'ad-creatives' — AI-generated images, public read
-- 2. 'voiceovers' — AI-generated audio files, public read
-- 3. 'product-images' — Product catalog images, public read
-- 4. 'csv-uploads' — Sales CSV imports, private
-- 5. 'brand-assets' — Logos, brand images, public read
```

---

## 11. Key Integration Notes for Claude Code

**Workflow reminder:** The UI is generated first via Lovable (Document 03). Claude Code then receives the generated Next.js codebase and uses this document + Document 05 to wire up all backend services, APIs, database connections, and integrations. Claude Code should NOT regenerate the UI — only connect it to real data and services.

**Critical dependencies between services:**
- Clerk webhook must sync users to Supabase before any other operation
- Social OAuth tokens must be encrypted before storing in `social_accounts`
- Kafka consumers must be running before engagement sync works
- Redis must be available for caching and Celery task queue
- Gemini API has rate limits — implement exponential backoff

---

*This document is the technical reference for setting up every layer of AdPulse. Use alongside Document 04 (prerequisites) and Document 05 (Claude Code integration prompt).*

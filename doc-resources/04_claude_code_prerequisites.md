# AdPulse — Prerequisites & Context for Claude Code

---

## 1. What Claude Code Needs to Know

This document provides context so Claude Code understands the project state, what's already built, what needs to be built, and the constraints.

### Project State When Claude Code Starts
- **Frontend (Next.js):** Already generated via Lovable. It's a complete UI with mock data — all pages, components, layouts, charts, and animations are in place. The code lives in the project root as a Next.js 14 App Router project.
- **Backend (FastAPI):** Does NOT exist yet. Claude Code creates this from scratch.
- **Database:** Supabase project exists but tables may or may not be created. Claude Code should provide SQL and guide setup.
- **Infrastructure:** Docker Compose, Kafka, Redis — not set up yet. Claude Code configures these.

### What Claude Code Should NOT Do
- Do NOT regenerate or redesign UI components — they're already styled and working
- Do NOT change the TailwindCSS theme, color scheme, or glass morphism styling
- Do NOT replace shadcn/ui components with other libraries
- Do NOT remove or restructure the page routing
- Do NOT break existing Framer Motion animations or Three.js elements

### What Claude Code SHOULD Do
- Replace all mock/placeholder data with real API calls
- Add Clerk authentication (wrap pages, protect routes, add middleware)
- Create Supabase client and connect to real database
- Build the FastAPI backend with all routers, services, and ML endpoints
- Set up Docker Compose for local development services
- Wire up Razorpay payment flow
- Connect social API OAuth flows
- Set up Kafka producers/consumers
- Add Redis caching layer
- Create environment files with all required variables
- Set up HubSpot CRM integration

---

## 2. External Services — Setup Checklist

Claude Code should remind the user to set up these services and provide their credentials before integration can work:

### Must Have (Phase 1)
| Service | Setup URL | Keys Needed |
|---|---|---|
| **Clerk** | https://dashboard.clerk.com | `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY` |
| **Supabase** | https://supabase.com/dashboard | `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` |
| **Google Gemini** | https://ai.google.dev | `GEMINI_API_KEY` |

### Must Have (Phase 2)
| Service | Setup URL | Keys Needed |
|---|---|---|
| **Twitter/X API** | https://developer.x.com | `TWITTER_BEARER_TOKEN`, `TWITTER_API_KEY`, `TWITTER_API_SECRET`, `TWITTER_ACCESS_TOKEN`, `TWITTER_ACCESS_TOKEN_SECRET` |
| **Facebook/Instagram** | https://developers.facebook.com | `FACEBOOK_APP_ID`, `FACEBOOK_APP_SECRET` (Instagram uses same app) |
| **Razorpay** | https://dashboard.razorpay.com | `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` |

### Must Have (Phase 3)
| Service | Setup URL | Keys Needed |
|---|---|---|
| **HubSpot** | https://developers.hubspot.com | `HUBSPOT_API_KEY` or OAuth credentials |
| **Groq** | https://console.groq.com | `GROQ_API_KEY` |

### Development Tools
| Tool | Purpose | Required |
|---|---|---|
| **Docker Desktop** | Running Kafka, Redis, PostgreSQL locally | Yes |
| **ngrok** | Exposing localhost for webhooks (Clerk, Razorpay, social) | Yes for webhooks |
| **Postman / Insomnia** | API testing | Recommended |

---

## 3. Supabase Configuration Guide

### 3.1 — Project Setup
1. Go to supabase.com → New Project
2. Choose region closest to target users (e.g., Mumbai for India)
3. Set a strong database password
4. Note the project URL and anon key from Settings → API

### 3.2 — Database Schema
Run the complete SQL schema from Document 02 (Section 3) in the Supabase SQL Editor. This creates all tables, indexes, and RLS policies.

### 3.3 — Storage Buckets
Create these buckets in Supabase Storage:

```
Bucket Name       | Public | Purpose
------------------|--------|----------------------------------
ad-creatives      | Yes    | AI-generated ad images
voiceovers        | Yes    | AI-generated voiceover audio
product-images    | Yes    | Product catalog images
csv-uploads       | No     | Sales data CSV imports
brand-assets      | Yes    | Logos, brand images
```

### 3.4 — RLS Policies
The SQL schema includes basic RLS. For Clerk integration, the RLS policies need to verify `clerk_id` from the JWT. Claude Code should set up Supabase to accept Clerk JWTs:

1. In Supabase Dashboard → Authentication → JWT Settings
2. Set JWT Secret to match Clerk's JWT template
3. Or use service role key from FastAPI (bypasses RLS)

### 3.5 — Edge Functions (Optional)
Supabase Edge Functions can handle webhooks if needed. For MVP, Next.js API routes handle this.

---

## 4. Clerk Authentication Setup

### 4.1 — Clerk Project Configuration
1. Create Clerk application at dashboard.clerk.com
2. Enable sign-in methods: Email + Google OAuth + GitHub OAuth
3. Create JWT template for Supabase:
   - Go to JWT Templates → New Template → Supabase
   - This allows Supabase RLS to verify Clerk sessions

### 4.2 — Next.js Integration Points
Claude Code should:
1. Install `@clerk/nextjs`
2. Add `ClerkProvider` to `app/layout.tsx`
3. Create `middleware.ts` at project root to protect `/dashboard/*` routes
4. Add `<SignIn />` and `<SignUp />` components to auth pages
5. Use `useUser()` hook in dashboard components for user data
6. Set up webhook endpoint at `/api/webhooks/clerk` to sync users to Supabase

### 4.3 — Middleware Pattern
```typescript
// middleware.ts — Claude Code should create this
// Protect all /dashboard routes
// Allow public access to /, /sign-in, /sign-up, /api/webhooks/*
// Redirect unauthenticated users to /sign-in
```

---

## 5. Razorpay Payment Integration

### 5.1 — Plans to Create in Razorpay Dashboard
| Plan | Amount | Interval | Razorpay Plan ID |
|---|---|---|---|
| Pro Monthly | ₹2,999 | monthly | Create in dashboard |
| Pro Yearly | ₹29,990 | yearly | Create in dashboard |
| Enterprise Monthly | ₹9,999 | monthly | Create in dashboard |
| Enterprise Yearly | ₹99,990 | yearly | Create in dashboard |

### 5.2 — Integration Flow
1. User clicks "Upgrade" → Frontend opens Razorpay checkout
2. Razorpay processes payment → sends webhook to `/api/webhooks/razorpay`
3. Webhook handler verifies signature → updates `subscriptions` table in Supabase
4. User's plan updates in real-time

### 5.3 — Webhook Events to Handle
- `subscription.authenticated` — Subscription created
- `subscription.activated` — Payment successful
- `subscription.charged` — Recurring payment
- `subscription.cancelled` — User cancelled
- `subscription.paused` — Subscription paused
- `payment.failed` — Payment failed

---

## 6. Social API OAuth Flow

### 6.1 — General Pattern
All social platforms follow this flow:
1. User clicks "Connect Instagram/Facebook/X" in Settings
2. Frontend redirects to platform OAuth consent screen
3. Platform redirects back to `/api/auth/callback/{platform}`
4. Callback handler exchanges code for tokens
5. Tokens encrypted and stored in `social_accounts` table
6. Background job starts initial data sync

### 6.2 — Twitter/X Specifics
- Uses OAuth 2.0 with PKCE
- Required scopes: `tweet.read`, `tweet.write`, `users.read`, `offline.access`
- Rate limits: 300 tweets/3hr, 500 requests/15min for reads
- Implement exponential backoff for rate limit errors

### 6.3 — Facebook/Instagram Specifics
- Uses Facebook Login OAuth
- Instagram requires Facebook Page + Instagram Business Account
- Required permissions: `pages_manage_posts`, `instagram_basic`, `instagram_content_publish`, `ads_management`, `read_insights`
- Long-lived tokens last 60 days — implement refresh logic

### 6.4 — Token Security
- NEVER store raw tokens in the database
- Encrypt using AES-256 before storage
- Decrypt only in the backend service layer
- Implement token refresh cron job (daily)

---

## 7. Kafka Configuration

### 7.1 — Topics to Create
```bash
# Run after Kafka is up via Docker
kafka-topics --create --topic engagement.raw --partitions 3 --replication-factor 1 --bootstrap-server localhost:9092
kafka-topics --create --topic engagement.processed --partitions 3 --replication-factor 1 --bootstrap-server localhost:9092
kafka-topics --create --topic campaign.events --partitions 3 --replication-factor 1 --bootstrap-server localhost:9092
kafka-topics --create --topic model.triggers --partitions 1 --replication-factor 1 --bootstrap-server localhost:9092
kafka-topics --create --topic ad.generation --partitions 3 --replication-factor 1 --bootstrap-server localhost:9092
kafka-topics --create --topic crm.sync --partitions 1 --replication-factor 1 --bootstrap-server localhost:9092
```

### 7.2 — Consumer Groups
| Consumer Group | Topic | Purpose |
|---|---|---|
| `feature-updater` | `engagement.raw` | Updates feature store in Redis |
| `metrics-persister` | `engagement.processed` | Writes to Supabase engagements table |
| `model-trigger` | `model.triggers` | Triggers ML model retraining |
| `ad-generator` | `ad.generation` | Processes ad generation jobs via Gemini |
| `crm-syncer` | `crm.sync` | Syncs leads/contacts to HubSpot |

---

## 8. Redis Usage Map

| Key Pattern | Purpose | TTL |
|---|---|---|
| `cache:analytics:{store_id}` | Cached analytics dashboard data | 5 min |
| `cache:recommendations:{store_id}` | Cached ML recommendations | 15 min |
| `feature:{store_id}:{product_id}` | ML feature store values | 1 hour |
| `session:{user_id}` | User session data | 24 hours |
| `rate_limit:{user_id}:{endpoint}` | API rate limiting | 1 min |
| `task:{task_id}` | Celery task status tracking | 1 hour |
| `lock:sync:{account_id}` | Distributed lock for data sync | 10 min |

---

## 9. HubSpot Integration Details

### 9.1 — Objects to Sync
| AdPulse Entity | HubSpot Object | Sync Direction |
|---|---|---|
| Leads | Contacts | AdPulse → HubSpot |
| Campaigns | Deals | AdPulse → HubSpot |
| Lead lifecycle stage | Deal stage | Bidirectional |
| Engagement metrics | Custom properties | AdPulse → HubSpot |

### 9.2 — Custom Properties to Create in HubSpot
- `adpulse_lead_score` (number) — ML-generated lead score
- `adpulse_source_campaign` (text) — Campaign that generated the lead
- `adpulse_source_platform` (text) — Platform the lead came from
- `adpulse_last_engagement` (datetime) — Last engagement timestamp

### 9.3 — Sync Triggers
- New lead captured → Create HubSpot contact
- Lead stage change → Update HubSpot deal stage
- Campaign completed → Update deal properties
- Manual sync button → Full bidirectional sync

---

## 10. ML Model Serving Architecture

### 10.1 — Model Storage
- Trained models saved as `.pkl` (XGBoost) or `.pt` (PyTorch) files
- Stored in Supabase Storage `model-artifacts` bucket
- Model metadata tracked in `model_registry` table (version, accuracy, training date)

### 10.2 — Inference Pattern
```
Request → FastAPI → Check Redis cache → 
  Hit: Return cached prediction
  Miss: Load model → Run inference → Cache result → Return
```

### 10.3 — Retraining Pipeline (Airflow)
- **Daily:** Refresh feature store from new engagement data
- **Weekly:** Retrain CTR model and recommender
- **Monthly:** Full model evaluation, drift detection, retraining with expanded data
- For MVP: Manual trigger via `/api/pipeline/trigger-retrain` endpoint

---

## 11. File Structure Claude Code Should Create

When Claude Code starts, it should create these backend files and modify the frontend to connect:

### New Files (Backend)
```
backend/
├── app/
│   ├── __init__.py
│   ├── main.py
│   ├── config.py
│   ├── celery_app.py
│   ├── routers/ (all router files from Doc 02)
│   ├── services/ (all service files from Doc 02)
│   ├── ml/ (ML model files)
│   ├── models/ (Pydantic schemas)
│   ├── db/
│   │   ├── supabase_client.py
│   │   └── redis_client.py
│   └── utils/
│       ├── encryption.py (token encryption)
│       └── rate_limiter.py
├── requirements.txt
├── Dockerfile
└── .env
```

### Modified Files (Frontend)
```
frontend/
├── src/
│   ├── app/layout.tsx          # Add ClerkProvider
│   ├── app/(auth)/             # Wire Clerk components
│   ├── app/api/                # Add real API route handlers
│   ├── lib/
│   │   ├── supabase.ts         # NEW: Supabase client
│   │   ├── api.ts              # NEW: FastAPI client wrapper
│   │   └── clerk.ts            # NEW: Clerk utilities
│   └── components/dashboard/   # Replace mock data with hooks
├── middleware.ts                # NEW: Clerk auth middleware
├── .env.local                  # NEW: Environment variables
└── package.json                # Add: @clerk/nextjs, @supabase/supabase-js, razorpay
```

### Infrastructure Files
```
infra/
├── docker-compose.yml
├── supabase/
│   └── migrations/
│       └── 001_initial_schema.sql
└── kafka/
    └── create-topics.sh
```

---

*This document ensures Claude Code has full context before making any changes. It should be read alongside Documents 01, 02, and 05.*

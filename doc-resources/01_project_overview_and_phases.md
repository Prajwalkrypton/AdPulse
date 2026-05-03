# AdPulse — Project Overview, Phase-Wise Breakdown & Codebase Blueprint

---

## 1. What Is AdPulse?

AdPulse is an AI-powered marketing automation hub designed for small businesses and startups. It replaces the fragmented workflow of designing ads, choosing audiences, publishing across platforms, and tracking results — with a single intelligent system that learns and improves over time.

**The core loop:** Ingest business data → AI generates ads → publish across Instagram, Facebook, X → track engagement → feed results back into models → next campaign is smarter.

---

## 2. Target Users & Problem

**Who:** Small business owners, solo entrepreneurs, D2C brands, local shops, freelance marketers.

**Problem:** These users lack budget for agencies, expertise for complex tools (Meta Ads Manager, HubSpot), and time to manage multi-platform campaigns. Existing tools are either too expensive, too complex, or platform-locked.

**Solution:** AdPulse gives them enterprise-grade marketing automation — AI-generated creatives (text, image, voiceover via Gemini), ML-driven targeting, cross-platform publishing, CRM lead capture, and a self-learning feedback loop — all from one dashboard.

---

## 3. Core Capabilities

| Capability | Description |
|---|---|
| AI Ad Generation | Google Gemini generates ad copy, visuals, and voiceovers from product catalogs and brand profiles |
| Cross-Platform Publishing | Single-action deployment to Instagram, Facebook, and X with platform-specific formatting |
| Market Intelligence | Analyzes engagement data, seasonal trends, and sales history to surface actionable insights |
| Recommendation Engine | ML-powered product and audience recommendations using collaborative filtering and CTR prediction |
| Campaign Orchestration | A/B testing, budget allocation, scheduling, and automatic scaling of winning variants |
| Performance Analytics | Real-time dashboards for CTR, ROAS, CPA, reach, and audience behavior |
| CRM Hub | Auto-captures leads from campaigns, scores them, manages customer lifecycle |
| Feedback Loop | Every sale and engagement data point feeds back into model retraining |

---

## 4. Chosen Tech Stack (Adapted for Implementation)

The original doc specifies React + FastAPI. Based on your requirements, we adapt to **Next.js (frontend) + FastAPI (backend/ML) + supporting services**:

### Frontend Layer
| Tool | Purpose |
|---|---|
| **Next.js 14+ (App Router, TSX)** | Main frontend — SSR, routing, API routes for BFF pattern |
| **TailwindCSS + shadcn/ui** | Styling system — dark theme, glass UI, professional aesthetic |
| **Framer Motion** | Scroll animations, 3D interactions, micro-interactions |
| **Three.js / React Three Fiber** | 3D interactive elements on dashboard (rotating models, data globes) |
| **Recharts / Chart.js** | Data visualization — CTR charts, engagement graphs, ROAS tracking |
| **Clerk** | Authentication — login, signup, OAuth, session management |

### Backend Layer (FastAPI — Python)
| Tool | Purpose |
|---|---|
| **FastAPI** | Core API server — campaign management, analytics, ML model serving |
| **Celery + Redis** | Async task queue — ad generation jobs, data sync, model inference |
| **Kafka (or Redis Streams for MVP)** | Event streaming — engagement data pipeline, real-time metrics |
| **Apache Airflow** | Batch ETL — model retraining, data aggregation, scheduled sync |

### Database & Storage
| Tool | Purpose |
|---|---|
| **Supabase (PostgreSQL)** | Primary database — users, campaigns, products, analytics, CRM |
| **Redis** | Caching — session data, feature store, real-time metrics |
| **Supabase Storage (S3-compatible)** | Media storage — ad creatives, images, voiceover files |

### AI/ML Layer
| Tool | Purpose |
|---|---|
| **Google Gemini API** | Ad copy, image, and voiceover generation |
| **Groq (LLM inference)** | Fast LLM inference for real-time features (chat, quick analysis) |
| **Anthropic Claude API** | Backup LLM, complex analysis, content moderation |
| **PyTorch + XGBoost** | CTR prediction, recommendation models |
| **Prophet / LSTM** | Seasonal demand forecasting |
| **HuggingFace Transformers** | Sentiment analysis (BERT-based) |

### Integrations
| Tool | Purpose |
|---|---|
| **Instagram Graph API** | Post publishing, engagement metrics, audience data |
| **Facebook Marketing API** | Campaign creation, ad management, analytics |
| **X (Twitter) API v2** | Tweet publishing, engagement tracking, audience insights |
| **HubSpot API** | CRM sync — contacts, deals, lifecycle stages, lead scoring |
| **Razorpay** | Payment processing — subscription billing, plan management |

### DevOps & Infrastructure
| Tool | Purpose |
|---|---|
| **Docker + Docker Compose** | Containerization — local dev and production |
| **Vercel** | Next.js deployment |
| **Railway / Render / AWS** | FastAPI deployment |
| **GitHub Actions** | CI/CD pipelines |

---

## 5. Phase-Wise Implementation Plan

### Phase 1 — Foundation (Weeks 1–3)
**Goal:** Skeleton app with auth, basic UI, database schema, and project structure.

**Deliverables:**
- Next.js project scaffolded via Lovable with dark theme glass UI
- Clerk authentication (login, signup, OAuth with Google/GitHub)
- Supabase project with full schema (users, stores, products, campaigns, engagements, recommendations)
- FastAPI project with health check, CORS, basic routers
- Docker Compose for local development (FastAPI + Redis + Kafka)
- Environment configuration (.env.local for Next.js, .env for FastAPI)

**Key tables to create:**
```
users, stores, products, sales, social_accounts,
posts, engagements, campaigns, campaign_variants,
recommendations, leads, lead_scores
```

### Phase 2 — Core Features (Weeks 4–7)
**Goal:** Ad generation, social platform integration, basic campaign flow.

**Deliverables:**
- Gemini API integration for ad copy + image generation
- Social OAuth linking (Instagram, Facebook, X)
- Campaign creation flow (select product → generate variants → preview → publish)
- Basic engagement data ingestion from social APIs
- Campaign dashboard with real-time metrics (Recharts)
- Product catalog management (CRUD + CSV upload)
- Redis caching for API responses and feature store

### Phase 3 — Intelligence Layer (Weeks 8–11)
**Goal:** ML models, recommendation engine, analytics.

**Deliverables:**
- CTR prediction model (XGBoost) — training pipeline + inference endpoint
- Product recommendation engine (collaborative filtering)
- Sentiment analysis on engagement comments (BERT via HuggingFace)
- Seasonal demand forecasting (Prophet)
- A/B test manager — variant comparison and auto-scaling
- Advanced analytics dashboard — ROAS, CPA, audience segments
- Airflow DAGs for batch retraining

### Phase 4 — CRM & Integrations (Weeks 12–14)
**Goal:** HubSpot CRM sync, lead management, payment.

**Deliverables:**
- HubSpot integration — bidirectional contact sync, deal creation, lifecycle stages
- Lead capture from campaigns — auto-qualify and score
- Razorpay integration — subscription plans (Free, Pro, Enterprise)
- Kafka event pipeline — engagement events → feature store → model triggers
- Webhook receivers for social platform callbacks

### Phase 5 — Polish & Scale (Weeks 15–18)
**Goal:** Production hardening, monitoring, performance.

**Deliverables:**
- Groq integration for fast real-time inference
- Voiceover generation via Gemini
- MLOps — model registry, drift detection, canary deployments
- Rate limiting, WAF, audit logging
- Performance optimization — ISR, edge caching, DB indexing
- Comprehensive error handling and fallback flows
- Documentation and API specs (OpenAPI)

---

## 6. Codebase Blueprint

```
adpulse/
├── frontend/                          # Next.js app (generated via Lovable, then extended)
│   ├── src/
│   │   ├── app/                       # App Router pages
│   │   │   ├── (auth)/               # Login, signup (Clerk)
│   │   │   ├── (dashboard)/          # Main dashboard layout
│   │   │   │   ├── overview/         # KPI overview
│   │   │   │   ├── campaigns/        # Campaign management
│   │   │   │   ├── analytics/        # Charts and reports
│   │   │   │   ├── products/         # Product catalog
│   │   │   │   ├── ads/              # Ad composer + preview
│   │   │   │   ├── crm/              # Leads and contacts
│   │   │   │   ├── settings/         # Account, billing, integrations
│   │   │   │   └── pipeline/         # Data pipeline status
│   │   │   ├── api/                  # Next.js API routes (BFF)
│   │   │   │   ├── campaigns/
│   │   │   │   ├── analytics/
│   │   │   │   ├── webhooks/
│   │   │   │   └── payments/
│   │   │   └── layout.tsx
│   │   ├── components/
│   │   │   ├── ui/                   # shadcn components
│   │   │   ├── dashboard/            # Dashboard-specific components
│   │   │   ├── charts/               # Recharts wrappers
│   │   │   ├── 3d/                   # Three.js components
│   │   │   └── layout/               # Nav, sidebar, header
│   │   ├── lib/
│   │   │   ├── supabase.ts           # Supabase client
│   │   │   ├── api.ts                # FastAPI client
│   │   │   └── utils.ts
│   │   ├── hooks/                    # Custom React hooks
│   │   ├── types/                    # TypeScript interfaces
│   │   └── styles/
│   ├── public/                       # Static assets, stock images
│   ├── next.config.js
│   ├── tailwind.config.ts
│   └── package.json
│
├── backend/                           # FastAPI service
│   ├── app/
│   │   ├── main.py                   # FastAPI app entry
│   │   ├── config.py                 # Settings, env vars
│   │   ├── routers/
│   │   │   ├── auth.py               # Social OAuth flows
│   │   │   ├── campaigns.py          # Campaign CRUD + orchestration
│   │   │   ├── analytics.py          # Metrics and reports
│   │   │   ├── products.py           # Product management
│   │   │   ├── ads.py                # Ad generation (Gemini)
│   │   │   ├── recommendations.py    # ML recommendations
│   │   │   ├── crm.py                # HubSpot sync
│   │   │   ├── payments.py           # Razorpay webhooks
│   │   │   └── pipeline.py           # Pipeline status
│   │   ├── services/
│   │   │   ├── gemini_service.py     # Gemini API wrapper
│   │   │   ├── groq_service.py       # Groq LLM wrapper
│   │   │   ├── social/
│   │   │   │   ├── instagram.py
│   │   │   │   ├── facebook.py
│   │   │   │   └── twitter.py
│   │   │   ├── hubspot_service.py
│   │   │   ├── razorpay_service.py
│   │   │   └── kafka_service.py
│   │   ├── ml/
│   │   │   ├── ctr_model.py          # CTR prediction
│   │   │   ├── recommender.py        # Product recommendations
│   │   │   ├── sentiment.py          # Sentiment analysis
│   │   │   ├── forecaster.py         # Demand forecasting
│   │   │   └── training/             # Training scripts + Airflow DAGs
│   │   ├── models/                   # Pydantic models
│   │   ├── db/
│   │   │   ├── supabase_client.py
│   │   │   └── redis_client.py
│   │   └── utils/
│   ├── requirements.txt
│   ├── Dockerfile
│   └── docker-compose.yml
│
├── infra/
│   ├── docker-compose.yml            # Full stack compose
│   ├── kafka/                        # Kafka config
│   ├── airflow/                      # Airflow DAGs
│   └── supabase/
│       ├── migrations/               # SQL migrations
│       └── seed.sql                  # Seed data
│
└── claude_resources/                  # These 5 docs
    ├── 01_project_overview_and_phases.md
    ├── 02_architecture_blueprint_setup.md
    ├── 03_lovable_ui_prompt.md
    ├── 04_claude_code_prerequisites.md
    └── 05_claude_code_integration_prompt.md
```

---

## 7. What Lovable Generates vs What Claude Code Builds

| Concern | Lovable (UI Generation) | Claude Code (Backend Integration) |
|---|---|---|
| Pages & Routing | All pages, layouts, navigation | Connects pages to real API endpoints |
| Components | Dashboard cards, charts, modals, forms | Adds data fetching, state management |
| Styling | Full dark theme, glass UI, animations | Preserves styling, adds loading states |
| Auth | Login/signup page shells | Wires Clerk auth, protected routes |
| API | Mock data and placeholder functions | Real Supabase queries, FastAPI calls |
| 3D Elements | Static Three.js scenes | Connects to real data for visualization |
| Payment | Pricing page UI | Razorpay integration, webhook handling |

---

## 8. Success Metrics

| Metric | Target |
|---|---|
| Ad generation time | < 2 minutes from product selection to publish-ready |
| Campaign CTR improvement | 15-25% over manual campaigns after 3 cycles |
| Platform coverage | Instagram + Facebook + X from single interface |
| User onboarding | Product catalog → first AI ad in under 10 minutes |
| System uptime | 99.5% for MVP, 99.9% for production |

---

*This document serves as the master reference for understanding AdPulse scope, phases, and technical direction. Documents 02-05 provide implementation-specific details.*

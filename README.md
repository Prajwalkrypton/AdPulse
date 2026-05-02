<div align="center">

```
 █████╗ ██████╗ ██████╗ ██╗   ██╗██╗     ███████╗███████╗
██╔══██╗██╔══██╗██╔══██╗██║   ██║██║     ██╔════╝██╔════╝
███████║██║  ██║██████╔╝██║   ██║██║     ███████╗█████╗  
██╔══██║██║  ██║██╔═══╝ ██║   ██║██║     ╚════██║██╔══╝  
██║  ██║██████╔╝██║     ╚██████╔╝███████╗███████║███████╗
╚═╝  ╚═╝╚═════╝ ╚═╝      ╚═════╝ ╚══════╝╚══════╝╚══════╝
```

### AI-Powered Marketing Automation Platform

*Real-time campaign intelligence · Generative ad creation · Multi-channel analytics*

---

![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white)
![React](https://img.shields.io/badge/React_19-61DAFB?style=for-the-badge&logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![TanStack](https://img.shields.io/badge/TanStack-FF4154?style=for-the-badge&logo=reactquery&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white)
![Redis](https://img.shields.io/badge/Redis-DC382D?style=for-the-badge&logo=redis&logoColor=white)
![Kafka](https://img.shields.io/badge/Apache_Kafka-231F20?style=for-the-badge&logo=apachekafka&logoColor=white)
![Airflow](https://img.shields.io/badge/Apache_Airflow-017CEE?style=for-the-badge&logo=apacheairflow&logoColor=white)
![Celery](https://img.shields.io/badge/Celery-37814A?style=for-the-badge&logo=celery&logoColor=white)
![Clerk](https://img.shields.io/badge/Clerk-6C47FF?style=for-the-badge&logo=clerk&logoColor=white)
![Razorpay](https://img.shields.io/badge/Razorpay-02042B?style=for-the-badge&logo=razorpay&logoColor=white)
![HubSpot](https://img.shields.io/badge/HubSpot-FF7A59?style=for-the-badge&logo=hubspot&logoColor=white)
![Gemini](https://img.shields.io/badge/Gemini_AI-8E75B2?style=for-the-badge&logo=google&logoColor=white)
![Python](https://img.shields.io/badge/Python_3.12-3776AB?style=for-the-badge&logo=python&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-2496ED?style=for-the-badge&logo=docker&logoColor=white)

</div>

---

## 🎯 What is AdPulse?

AdPulse is a **full-stack SaaS marketing command centre** built for modern brands. It unifies campaign management, AI-generated ad creative, real-time engagement analytics, CRM sync, and subscription billing into a single platform — powered by an event-driven microservice architecture.

---

## 🏗️ System Architecture

```mermaid
flowchart TB
    subgraph FE["🌐 Frontend — Vite + React 19"]
        UI["TanStack Router · shadcn/ui · Recharts"]
    end

    subgraph AUTH["🔐 Auth — Clerk"]
        JW["JWT / JWKS Verification"]
    end

    subgraph BE["⚙️ Backend — FastAPI :8000"]
        API["REST API (9 routers)"]
        CW["Celery Workers"]
        CB["Celery Beat"]
    end

    subgraph STREAM["📡 Event Streaming"]
        KF["Apache Kafka :9092"]
        ZK["Zookeeper"]
    end

    subgraph ORCH["📊 Orchestration — Airflow :8080"]
        DAG["DAGs: engagement · retrain · HubSpot"]
    end

    subgraph DATA["🗄️ Data Layer"]
        RD["Redis :6379\nCache · Celery Broker"]
        SB["Supabase PostgreSQL\nREST via service role key"]
    end

    subgraph AI["🤖 AI Layer"]
        GM["Gemini API"]
        GR["Groq API"]
    end

    subgraph INT["🔗 Integrations"]
        RZ["💳 Razorpay"]
        HS["🟠 HubSpot CRM"]
        TW["𝕏 Twitter/X"]
        FB["📘 Facebook"]
    end

    UI -->|REST + JWT| API
    UI <-->|Auth| JW
    JW -->|verify token| API
    API --> RD
    API -->|service role| SB
    API -->|produce| KF
    KF --> ZK
    KF -->|consume| CW
    CW --> SB
    CB -->|schedule| KF
    DAG -->|HTTP trigger| API
    API <-->|generate| GM
    API <-->|generate| GR
    API <-->|subscriptions| RZ
    API <-->|bidirectional| HS
    API <-->|social posts| TW
    API <-->|social posts| FB
```

---

## 🧱 Service Blueprint

| Layer | Technology | Role |
|---|---|---|
| **Frontend** | Vite + React 19 + TanStack | SPA dashboard, file-based routing |
| **API** | FastAPI + Uvicorn | REST backend, JWT auth middleware |
| **Auth** | Clerk | User management, JWKS token verification |
| **Workers** | Celery + Redis | Async background jobs |
| **Streaming** | Apache Kafka + Zookeeper | High-throughput event pipeline |
| **Orchestration** | Apache Airflow | Scheduled DAGs (nightly syncs, ML retrain) |
| **Cache / Broker** | Redis | Rate limiting, Celery task queue |
| **Database** | Supabase (PostgreSQL) | Primary data store via REST |
| **AI** | Gemini + Groq | Ad copy generation, recommendations |
| **Payments** | Razorpay | Subscription billing |
| **CRM** | HubSpot | Bidirectional lead & contact sync |
| **Social** | Twitter/X · Facebook | Cross-channel publishing |

---

## ⚡ Why Kafka?

AdPulse processes **high-frequency engagement signals** — ad impressions, clicks, conversions — that arrive continuously from multiple social platforms. A synchronous REST call per event would bottleneck the API instantly.

Kafka decouples ingestion from processing:

```
Social Platform → Kafka Topic → Celery Consumer → Supabase
      (produce)     (buffer)       (process)        (persist)
```

**Topics in use:**
- `ad-engagement` — impression/click/conversion events
- `campaign-events` — campaign lifecycle changes
- `crm-sync` — HubSpot contact mutation queue
- `ad-generation` — async AI generation jobs

This lets the API return immediately, process events at consumer speed, and replay failures without data loss.

---

## 🌊 Why Airflow?

Certain AdPulse jobs are **time-scheduled batch operations**, not event-driven:

| DAG | Schedule | Purpose |
|---|---|---|
| `engagement_sync` | Nightly 03:00 IST | Pull engagement data, update analytics |
| `model_retrain` | Daily 04:00 IST | Drift detection + ML model retrain |
| `hubspot_sync` | Every 6 hours | Bidirectional CRM reconciliation |

These need retry logic, dependency chains, observability, and history — all built into Airflow. A `cron` job has none of that.

---

## 🚀 Feature Modules

```
📊 Analytics Dashboard    — real-time KPIs, platform breakdown, trend charts
📣 Campaign Manager       — create, schedule, pause, archive campaigns
🎨 Ad Studio              — AI-generated copy via Gemini / Groq
🛍️ Product Catalogue      — sync products, link to campaigns
🤖 Recommendations        — ML-powered campaign optimisation suggestions
🧑‍🤝‍🧑 CRM Sync               — HubSpot contacts ↔ AdPulse leads
💳 Billing                — Razorpay subscription checkout (pro_monthly)
⚙️  Settings               — Clerk profile, platform integrations, team
```

---

## 📁 Project Structure

```
AdPulse/
├── adpulse-webapp/          # Vite frontend
│   ├── src/routes/          # TanStack file-based routes
│   ├── src/components/      # shadcn/ui + custom AP components
│   ├── src/hooks/           # React Query API hooks
│   └── src/lib/api.ts       # Typed API client
├── backend/                 # FastAPI backend
│   ├── app/routers/         # 9 API routers
│   ├── app/services/        # Clerk, Razorpay, HubSpot, AI services
│   ├── app/workers/         # Kafka consumers (Celery)
│   ├── app/db/              # Supabase + Redis clients
│   └── app/models/          # Pydantic request/response models
├── infra/
│   ├── docker-compose.yml   # Redis · Kafka · Airflow
│   └── airflow/dags/        # Engagement · retrain · HubSpot DAGs
└── Run_instructions.md      # How to run everything
```

---

## ▶️ Quick Start

See **[Run_instructions.md](./Run_instructions.md)** for the full step-by-step guide.

**TL;DR** — 4 terminals:
1. Docker Desktop → start
2. `docker compose up -d redis zookeeper kafka kafka-init airflow-init airflow-webserver airflow-scheduler`
3. `uvicorn app.main:app --reload` (backend venv)
4. `bun run dev` (frontend)

| Service | URL |
|---|---|
| 🌐 App | http://localhost:5173 |
| 📖 API Docs | http://localhost:8000/docs |
| 🌊 Airflow | http://localhost:8080 `admin/admin` |

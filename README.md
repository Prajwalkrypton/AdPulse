# AdPulse

AI marketing command center with a TanStack frontend, FastAPI backend, Kafka event pipeline, Redis/Celery jobs, and PostgreSQL/Supabase-ready storage.

## What Is Wired Now

- Frontend TanStack Router pages call backend APIs through React Query hooks in `adpulse-webapp/src/hooks/useApiHooks.ts`.
- Frontend does **not** connect directly to Kafka or Airflow; both are checked and exposed by backend `GET /api/v1/pipeline`.
- Backend runs in mock-data mode by default, so dashboard, campaigns, products, analytics, CRM, recommendations, ads, and pipeline endpoints return useful data without Supabase keys.
- Kafka is configured for local Docker through `infra/docker-compose.yml` and topic creation in `infra/kafka/create-topics.sh`.
- The pipeline page is connected to `/api/v1/pipeline`, which returns health, event log, Kafka reachability, and Airflow reachability metadata.

## Install

Install these first:

- Node.js 20 or newer
- Python 3.11 or newer
- Docker Desktop
- Git

Frontend:

```bash
cd adpulse-webapp
npm install
copy .env.example .env
```

Backend:

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env
```

Infrastructure:

```bash
cd infra
docker compose up -d db redis zookeeper kafka kafka-init airflow-init airflow-webserver airflow-scheduler airflow-worker
```

## Run Locally

Terminal 1, backend:

```bash
cd backend
.venv\Scripts\activate
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

Terminal 2, frontend:

```bash
cd adpulse-webapp
npm run dev
```

Open:

- Frontend: http://localhost:5173
- Backend health: http://localhost:8000/health
- Backend docs: http://localhost:8000/docs
- Airflow UI: http://localhost:8080 (admin / admin)

## Mock Data Mode

`backend/.env` starts with:

```env
USE_MOCK_DATA=true
```

Keep this on while developing the UI and pipeline views. Turn it off only after Supabase tables, Redis, Kafka, and API credentials are ready:

```env
USE_MOCK_DATA=false
```

When mock mode is off, set at minimum:

```env
SUPABASE_URL=your_supabase_project_url
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key
REDIS_URL=redis://localhost:6379/0
KAFKA_BOOTSTRAP_SERVERS=localhost:9092
AIRFLOW_BASE_URL=http://localhost:8080
```

## API Map Used By TanStack

The frontend API client lives in `adpulse-webapp/src/lib/api.ts`.

- `GET /api/v1/campaigns?store_id=...`
- `POST /api/v1/campaigns`
- `POST /api/v1/ads/generate`
- `GET /api/v1/analytics?store_id=...`
- `GET /api/v1/products?store_id=...`
- `GET /api/v1/recommendations/{store_id}`
- `GET /api/v1/crm/leads?store_id=...`
- `GET /api/v1/pipeline?store_id=...`

React Query is provided at the root in `adpulse-webapp/src/routes/__root.tsx`, so all hooks are functional inside TanStack route components.

## Kafka Connection

Local Docker runs one Kafka broker instance and one Zookeeper instance:

- Host machine connects with `localhost:9092`.
- Docker services connect with `kafka:29092`.
- Topics are created by the `kafka-init` service.

Topics:

- `engagement.raw`
- `engagement.processed`
- `campaign.events`
- `model.triggers`
- `ad.generation`
- `crm.sync`

High-volume topics use 3 partitions. Local development uses replication factor `1` because there is only one broker. Production should use at least 3 brokers and replication factor `3`.

For backend running directly on your machine:

```env
KAFKA_BOOTSTRAP_SERVERS=localhost:9092
```

For backend running inside Docker Compose:

```env
KAFKA_BOOTSTRAP_SERVERS=kafka:29092
```

Verify topics:

```bash
cd infra
docker compose exec kafka kafka-topics --list --bootstrap-server kafka:29092
```

Trigger a pipeline event:

```bash
curl -X POST http://localhost:8000/api/v1/pipeline/trigger-sync
```

## Airflow Connection

Airflow is consumed through backend health probing (no direct frontend auth/session coupling):

- Backend checks `AIRFLOW_BASE_URL/health` and returns status from `GET /api/v1/pipeline`.
- Frontend pipeline page displays this as "Airflow Connectivity".

Backend env:

```env
AIRFLOW_BASE_URL=http://localhost:8080
AIRFLOW_HEALTH_TIMEOUT_SECONDS=2.0
```

Verify from terminal:

```bash
curl http://localhost:8080/health
curl http://localhost:8000/api/v1/pipeline
```

## External APIs To Add Later

Put these in `backend/.env` when ready:

- Supabase: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`
- Gemini: `GEMINI_API_KEY`
- Groq: `GROQ_API_KEY`
- HubSpot: `HUBSPOT_API_KEY` or OAuth client fields
- Razorpay: `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`
- Clerk: `CLERK_SECRET_KEY`, `CLERK_JWT_PUBLIC_KEY`
- Facebook/Instagram: app IDs and secrets
- Twitter/X: bearer token and OAuth fields

Frontend only needs:

```env
VITE_API_URL=http://localhost:8000
```

## Common Checks

```bash
cd adpulse-webapp
npm run build
```

```bash
cd backend
python -m compileall app
```

```bash
curl http://localhost:8000/api/v1/pipeline
curl http://localhost:8000/api/v1/analytics?store_id=00000000-0000-0000-0000-000000000000
```

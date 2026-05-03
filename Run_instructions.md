# AdPulse — Run Instructions

## Prerequisites (one-time)

### 1. Install bun
```cmd
npm install -g bun
```
> Fallback if npm not available: download installer from https://bun.sh/docs/installation → Windows

### 2. Backend venv + deps
```cmd
cd E:\2nd Year\GitHub\AdPulse\backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
```
> Fallback if `python` not found: use `py -m venv .venv` instead

### 3. Frontend deps
```cmd
cd E:\2nd Year\GitHub\AdPulse\adpulse-webapp
bun install
```
> Fallback if bun fails: `npm install`

---

## Every time you run

### Step 1 — Start Docker Desktop
Open Docker Desktop from Start menu. Wait until the whale icon stops animating.

### Step 2 — Docker services (new terminal, leave running)
```cmd
cd E:\2nd Year\GitHub\AdPulse\infra
docker compose up -d redis zookeeper kafka kafka-init airflow-init airflow-webserver airflow-scheduler
```
> ⚠️ **Never include `api` in this command.** The `api` service in docker-compose.yml is a stale Docker image that steals port 8000 and breaks the backend. Always run the backend locally via uvicorn (Step 3) instead.
> Airflow UI takes ~60s on first boot: http://localhost:8080 (admin / admin)
> Fallback if compose fails: `docker-compose up -d ...` (older Docker installs use hyphen)

### Step 3 — Backend FastAPI (new terminal, leave running)
```cmd
cd E:\2nd Year\GitHub\AdPulse\backend
.venv\Scripts\activate
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```
> ✅ Confirm it's working: the terminal must show the startup banner ending with `Mock data: ON` (or OFF). If you don't see the banner, the wrong process is on port 8000.
> API docs: http://localhost:8000/docs
> Fallback if uvicorn missing: `pip install uvicorn` then retry

### Step 4 — Frontend Vite (new terminal, leave running)
```cmd
cd E:\2nd Year\GitHub\AdPulse\adpulse-webapp
bun run dev
```
> App: http://localhost:5173
> Fallback if bun fails: `npm run dev`

---

## Mock data (the only toggle you ever need)

Edit `backend/.env`:
```
USE_MOCK_DATA=true    # hardcoded demo data — no Supabase queries needed
USE_MOCK_DATA=false   # live Supabase data
```

This is the **only** setting that controls mock vs real data. Nothing else needs to change.

When `USE_MOCK_DATA=true`:
- Dashboard KPIs, campaigns, analytics, recommendations, and pipeline all return rich demo data from `backend/app/mock_data.py`
- `/api/v1/health/detailed` returns all services as `"mocked"` (shown in amber on Settings → System tab)
- No Redis, Kafka, or Supabase connection required — backend starts standalone

When `USE_MOCK_DATA=false`:
- All API calls hit real Supabase — make sure the Supabase URL and service role key are set in `backend/.env`
- Redis, Kafka, and Airflow are used if running

Restart uvicorn (Ctrl+C then re-run Step 3) after changing.

---

## CORS

The backend uses `allow_origin_regex = r"https?://(localhost|127\.0\.0\.1)(:\d+)?"` — this automatically allows any localhost port (5173, 4173, 8080, etc.). No manual CORS configuration needed for local development.

**After changing any backend code**: restart uvicorn for changes to take effect. CORS settings only activate on startup.

---

## URLs

| Service  | URL                        | Credentials   |
|----------|----------------------------|---------------|
| Frontend | http://localhost:5173      | Clerk login   |
| Backend  | http://localhost:8000/docs | —             |
| Airflow  | http://localhost:8080      | admin / admin |
| Redis    | localhost:6379             | —             |
| Kafka    | localhost:9092             | —             |

---

## Stop everything

```cmd
cd E:\2nd Year\GitHub\AdPulse\infra
docker compose down
```
Then Ctrl+C in the uvicorn and bun terminals.

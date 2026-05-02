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
> Airflow UI takes ~60s on first boot: http://localhost:8080 (admin / admin)
> Fallback if compose fails: `docker-compose up -d ...` (older Docker installs use hyphen)

### Step 3 — Backend FastAPI (new terminal, leave running)
```cmd
cd E:\2nd Year\GitHub\AdPulse\backend
.venv\Scripts\activate
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```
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

## Mock data

Edit `backend/.env`:
```
USE_MOCK_DATA=true    # hardcoded demo data, no Supabase queries
USE_MOCK_DATA=false   # live Supabase data (default)
```
Restart uvicorn (Ctrl+C then re-run Step 3) after changing.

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

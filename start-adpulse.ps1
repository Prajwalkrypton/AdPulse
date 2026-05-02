# ============================================================
# AdPulse — Start All Systems
# ============================================================
# FastAPI + Celery connect to Supabase via REST (keys in backend/.env).
# Airflow uses LocalExecutor + SQLite — no DB password required.
# ============================================================

# Start local Docker services (Redis, Kafka, Airflow)
Write-Host "Starting Docker services (Redis, Kafka, Airflow)..." -ForegroundColor Cyan
docker compose -f "e:\2nd Year\GitHub\AdPulse\infra\docker-compose.yml" up -d `
    redis zookeeper kafka kafka-init `
    airflow-init airflow-webserver airflow-scheduler

# Start backend (FastAPI via uvicorn)
Write-Host "Starting FastAPI backend on port 8000..." -ForegroundColor Cyan
Set-Location "e:\2nd Year\GitHub\AdPulse\backend"
if (Test-Path ".venv\Scripts\activate.ps1") {
    & .venv\Scripts\activate.ps1
} else {
    Write-Warning "No .venv found. Run: python -m venv .venv && .venv\Scripts\activate && pip install -r requirements.txt"
}
Start-Process -NoNewWindow -FilePath "python" -ArgumentList "-m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000"

# Start frontend (Vite dev server via bun)
Write-Host "Starting Vite frontend on port 5173..." -ForegroundColor Cyan
Set-Location "e:\2nd Year\GitHub\AdPulse\adpulse-webapp"
Start-Process -NoNewWindow -FilePath "bun" -ArgumentList "run dev"

Write-Host ""
Write-Host "All systems started:" -ForegroundColor Green
Write-Host "  Frontend  ->  http://localhost:5173" -ForegroundColor Green
Write-Host "  Backend   ->  http://localhost:8000/docs" -ForegroundColor Green
Write-Host "  Airflow   ->  http://localhost:8080  (admin / admin)" -ForegroundColor Green
Write-Host ""
Write-Host "Toggle mock data: set USE_MOCK_DATA=true/false in backend/.env" -ForegroundColor Yellow
Write-Host "Supabase always connected (REST). Mock mode only changes which data is returned." -ForegroundColor Yellow

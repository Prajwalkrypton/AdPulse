# ============================================================
# AdPulse Full-Stack Launcher
# Usage:
#   .\start.ps1                 — Docker infra + backend + frontend
#   .\start.ps1 -WithAirflow    — + Airflow (adds ~90s init time)
#   .\start.ps1 -MockOnly       — backend + frontend only (no Docker)
#   .\start.ps1 -Stop           — shut everything down
# ============================================================

param(
    [switch]$WithAirflow,
    [switch]$MockOnly,
    [switch]$Stop
)

$Root       = Split-Path -Parent $MyInvocation.MyCommand.Path
$Backend    = Join-Path $Root "backend"
$Frontend   = Join-Path $Root "adpulse-webapp"
$Infra      = Join-Path $Root "infra"

function Write-Header {
    Write-Host ""
    Write-Host "  ╔═══════════════════════════════════════════╗" -ForegroundColor Cyan
    Write-Host "  ║     AdPulse Full-Stack Launcher  v1.0    ║" -ForegroundColor Cyan
    Write-Host "  ╚═══════════════════════════════════════════╝" -ForegroundColor Cyan
    Write-Host ""
}

function Write-Step([string]$step, [string]$msg) {
    Write-Host "  [$step] $msg" -ForegroundColor Yellow
}

function Write-Ok([string]$msg) {
    Write-Host "       $msg" -ForegroundColor Green
}

function Write-Info([string]$msg) {
    Write-Host "       $msg" -ForegroundColor Gray
}

Write-Header

# ── STOP mode ────────────────────────────────────────────────────────────────
if ($Stop) {
    Write-Host "  Stopping AdPulse services..." -ForegroundColor Red
    Set-Location $Infra
    docker compose down
    Write-Host "  Docker services stopped." -ForegroundColor Green
    Write-Host "  (Backend/frontend terminal windows must be closed manually)" -ForegroundColor Gray
    Write-Host ""
    exit 0
}

# ── MOCK-ONLY mode ────────────────────────────────────────────────────────────
if ($MockOnly) {
    Write-Host "  MODE: Minimal  (mock data, no Docker required)" -ForegroundColor Magenta
    Write-Host ""

    Write-Step "1/2" "Starting FastAPI backend (mock mode)..."
    Start-Process powershell -ArgumentList @(
        "-NoExit",
        "-Command",
        "Set-Location '$Backend'; `$host.UI.RawUI.WindowTitle = 'AdPulse Backend'; Write-Host '  AdPulse Backend — mock mode' -ForegroundColor Cyan; uv run uvicorn app.main:app --reload --port 8000"
    )
    Start-Sleep -Seconds 2

    Write-Step "2/2" "Starting Vite frontend..."
    Start-Process powershell -ArgumentList @(
        "-NoExit",
        "-Command",
        "Set-Location '$Frontend'; `$host.UI.RawUI.WindowTitle = 'AdPulse Frontend'; Write-Host '  AdPulse Frontend' -ForegroundColor Cyan; bun run dev"
    )

    Write-Host ""
    Write-Host "  ✅  AdPulse is starting (mock mode)" -ForegroundColor Green
    Write-Host ""
    Write-Host "     Frontend  →  http://localhost:5173" -ForegroundColor White
    Write-Host "     API docs  →  http://localhost:8000/docs" -ForegroundColor White
    Write-Host ""
    Write-Host "  All pages show mock/demo data. To use real data:" -ForegroundColor Gray
    Write-Host "  1. Configure Supabase + Redis in backend/.env" -ForegroundColor Gray
    Write-Host "  2. Set USE_MOCK_DATA=false in backend/.env" -ForegroundColor Gray
    Write-Host "  3. Run: .\start.ps1  (full Docker mode)" -ForegroundColor Gray
    Write-Host ""
    exit 0
}

# ── FULL STACK mode ───────────────────────────────────────────────────────────
Write-Host "  MODE: Full stack  (Docker + Kafka + Redis + MinIO)" -ForegroundColor Green
if ($WithAirflow) {
    Write-Host "        Airflow enabled (+~90s for init)" -ForegroundColor Yellow
}
Write-Host ""

# Step 1 — Docker check
Write-Step "1/4" "Checking Docker Desktop..."
$null = docker info 2>&1
if ($LASTEXITCODE -ne 0) {
    Write-Host ""
    Write-Host "  ERROR: Docker Desktop is not running." -ForegroundColor Red
    Write-Host "  Please start Docker Desktop and try again." -ForegroundColor Red
    Write-Host "  Or use: .\start.ps1 -MockOnly  (no Docker needed)" -ForegroundColor Yellow
    Write-Host ""
    exit 1
}
Write-Ok "Docker Desktop is running ✓"

# Step 2 — Infrastructure
Write-Step "2/4" "Starting infrastructure (Redis, Zookeeper, Kafka, MinIO)..."
Set-Location $Infra
docker compose up -d redis zookeeper kafka kafka-init minio
if ($LASTEXITCODE -ne 0) {
    Write-Host "  WARNING: Some services may have failed. Check: docker compose ps" -ForegroundColor Yellow
}
Write-Ok "Core services started ✓"

if ($WithAirflow) {
    Write-Host ""
    Write-Step "+" "Starting Airflow (webserver + scheduler)..."
    docker compose up -d airflow-init
    Write-Info "Waiting 15s for airflow-init to complete..."
    Start-Sleep -Seconds 15
    docker compose up -d airflow-webserver airflow-scheduler
    Write-Ok "Airflow starting at http://localhost:8080 (admin / admin)"
    Write-Info "Airflow takes ~60s to fully initialize."
}

Write-Host ""
Write-Host "  Waiting 12s for Kafka broker to be ready..." -ForegroundColor Gray
Start-Sleep -Seconds 12

# Step 3 — Backend
Write-Step "3/4" "Starting FastAPI backend..."
Start-Process powershell -ArgumentList @(
    "-NoExit",
    "-Command",
    "Set-Location '$Backend'; `$host.UI.RawUI.WindowTitle = 'AdPulse Backend'; Write-Host '  AdPulse Backend — full stack' -ForegroundColor Cyan; uv run uvicorn app.main:app --reload --port 8000"
)
Write-Ok "Backend launching on port 8000..."
Start-Sleep -Seconds 3

# Step 4 — Frontend
Write-Step "4/4" "Starting Vite frontend..."
Start-Process powershell -ArgumentList @(
    "-NoExit",
    "-Command",
    "Set-Location '$Frontend'; `$host.UI.RawUI.WindowTitle = 'AdPulse Frontend'; Write-Host '  AdPulse Frontend' -ForegroundColor Cyan; bun run dev"
)
Write-Ok "Frontend launching on port 5173..."

# ── Summary ───────────────────────────────────────────────────────────────────
Write-Host ""
Write-Host "  ════════════════════════════════════════════" -ForegroundColor DarkGray
Write-Host "  ✅  AdPulse full stack is starting!" -ForegroundColor Green
Write-Host "  ════════════════════════════════════════════" -ForegroundColor DarkGray
Write-Host ""
Write-Host "     Frontend   →  http://localhost:5173" -ForegroundColor White
Write-Host "     API docs   →  http://localhost:8000/docs" -ForegroundColor White
Write-Host "     MinIO      →  http://localhost:9101        (adpulse / adpulse123)" -ForegroundColor White
Write-Host "     Redis      →  localhost:6380" -ForegroundColor White
Write-Host "     Kafka      →  localhost:9092" -ForegroundColor White
if ($WithAirflow) {
    Write-Host "     Airflow    →  http://localhost:8080        (admin / admin)" -ForegroundColor White
}
Write-Host ""
Write-Host "  Check service health:" -ForegroundColor Gray
Write-Host "    curl http://localhost:8000/api/v1/health/detailed" -ForegroundColor Gray
Write-Host ""
Write-Host "  Stop everything:" -ForegroundColor Gray
Write-Host "    .\start.ps1 -Stop" -ForegroundColor Gray
Write-Host ""

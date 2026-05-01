# PowerShell Script to Start All Systems for AdPulse

# Ensure Docker is running
Write-Host "Starting Docker containers..."
docker compose -f "e:\2nd Year\GitHub\AdPulse\infra\docker-compose.yml" up -d db redis zookeeper kafka kafka-init airflow-init airflow-webserver airflow-scheduler airflow-worker

# Activate Python virtual environment and start backend
Write-Host "Starting backend server..."
cd "e:\2nd Year\GitHub\AdPulse\backend"
.venv\Scripts\activate
Start-Process -NoNewWindow -FilePath "python" -ArgumentList "-m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000"

# Start frontend server
Write-Host "Starting frontend server..."
cd "e:\2nd Year\GitHub\AdPulse\adpulse-webapp"
npm install
Start-Process -NoNewWindow -FilePath "npm" -ArgumentList "run dev"

Write-Host "All systems are running. Access the app at http://localhost:5173"
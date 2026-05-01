# Apache Airflow Local Setup Guide (Windows / WSL2)

As part of the AdPulse architecture, Apache Airflow manages batch ETL pipelines, model retraining triggers, and scheduled data syncs (like HubSpot CRM syncs).

Since you are running Windows, running Airflow natively in Python is generally **not recommended** due to POSIX dependency requirements in Airflow. The best and officially supported method is to run Airflow via **Docker Compose with WSL2 backend**.

## Prerequisites

1. **Install Docker Desktop for Windows:**
   - Download from: [Docker Desktop](https://www.docker.com/products/docker-desktop/)
   - Install and ensure **"Use the WSL 2 based engine"** is checked in Settings -> General.

## Starting Airflow

Airflow has been integrated into the existing `docker-compose.yml` stack.

1. Open your terminal (PowerShell, Command Prompt, or WSL).
2. Navigate to the `infra` directory:
   ```bash
   cd infra
   ```
3. Start the entire infrastructure stack, including Airflow:
   ```bash
   docker-compose up -d
   ```

### What happens in the background?
- The `airflow-init` container will run first. It initializes the database tables inside PostgreSQL and creates a default Admin user.
- Once initialization is complete, `airflow-webserver`, `airflow-scheduler`, and `airflow-worker` will boot up.

## Accessing the Airflow UI

1. Open your browser and navigate to: **http://localhost:8080**
2. **Login Credentials:**
   - **Username:** `admin`
   - **Password:** `admin`

## Managing DAGs

- Airflow reads DAGs from the `infra/airflow/dags` directory.
- You can place your Python DAG scripts (e.g., `engagement_sync_dag.py`, `model_retrain_dag.py`) into this folder. Airflow's scheduler will parse them within a few minutes and they will appear in the UI.
- To trigger a DAG manually:
  1. Go to the Airflow UI DAGs list.
  2. Find your DAG and ensure the toggle switch on the left is **Unpaused (Blue)**.
  3. Click the **Play button ▶️** on the right side under "Actions".

## Troubleshooting

- **Container Port Conflicts:** If port `8080` is in use by another service on your host, you can change the port mapping in `docker-compose.yml` under `airflow-webserver` (e.g., `"8081:8080"`).
- **Viewing Logs:**
  ```bash
  docker-compose logs -f airflow-webserver
  ```
- **Permission Issues:** If Airflow complains about missing directories, create the required directories locally before running `docker-compose up -d`:
  ```bash
  mkdir -p airflow/dags airflow/logs airflow/plugins
  ```

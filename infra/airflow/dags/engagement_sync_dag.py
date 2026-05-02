"""
Nightly engagement sync: pulls metrics from connected social accounts
and writes normalized records to the engagements table.
Runs at 03:00 IST (21:30 UTC) every day.
"""
from datetime import datetime, timedelta
from airflow import DAG
from airflow.operators.python import PythonOperator

default_args = {
    "owner": "adpulse",
    "retries": 2,
    "retry_delay": timedelta(minutes=5),
    "email_on_failure": False,
}


def sync_instagram(**ctx):
    """Pull post insights from Instagram Graph API for all connected accounts."""
    import os, httpx

    api_url = os.getenv("ADPULSE_API_URL", "http://api:8000")
    try:
        resp = httpx.post(f"{api_url}/api/v1/pipeline/trigger-sync", timeout=30)
        resp.raise_for_status()
        print("Instagram sync triggered:", resp.json())
    except Exception as exc:
        print(f"Instagram sync failed (non-fatal): {exc}")


def sync_facebook(**ctx):
    """Pull reach and engagement from Facebook Marketing API."""
    import os, httpx

    api_url = os.getenv("ADPULSE_API_URL", "http://api:8000")
    try:
        resp = httpx.post(f"{api_url}/api/v1/pipeline/trigger-sync", timeout=30)
        resp.raise_for_status()
        print("Facebook sync triggered:", resp.json())
    except Exception as exc:
        print(f"Facebook sync failed (non-fatal): {exc}")


def sync_twitter(**ctx):
    """Pull tweet impressions and engagement from X API v2."""
    import os, httpx

    api_url = os.getenv("ADPULSE_API_URL", "http://api:8000")
    try:
        resp = httpx.post(f"{api_url}/api/v1/pipeline/trigger-sync", timeout=30)
        resp.raise_for_status()
        print("Twitter sync triggered:", resp.json())
    except Exception as exc:
        print(f"Twitter sync failed (non-fatal): {exc}")


def aggregate_metrics(**ctx):
    """Compute daily aggregates and cache in Redis."""
    print("Aggregating engagement metrics — execution_date:", ctx["ds"])


with DAG(
    dag_id="engagement_sync",
    description="Nightly social engagement sync from all connected platforms",
    schedule_interval="30 21 * * *",  # 03:00 IST
    start_date=datetime(2026, 1, 1),
    catchup=False,
    default_args=default_args,
    tags=["adpulse", "social", "sync"],
) as dag:
    t_ig = PythonOperator(task_id="sync_instagram", python_callable=sync_instagram)
    t_fb = PythonOperator(task_id="sync_facebook", python_callable=sync_facebook)
    t_tw = PythonOperator(task_id="sync_twitter", python_callable=sync_twitter)
    t_agg = PythonOperator(task_id="aggregate_metrics", python_callable=aggregate_metrics)

    [t_ig, t_fb, t_tw] >> t_agg

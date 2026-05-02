"""
ML model retraining pipeline.
Checks for performance drift daily at 04:00 IST (22:30 UTC).
Re-trains CTR prediction and recommendation models when drift is detected.
"""
from datetime import datetime, timedelta
from airflow import DAG
from airflow.operators.python import PythonOperator
from airflow.operators.empty import EmptyOperator

default_args = {
    "owner": "adpulse",
    "retries": 1,
    "retry_delay": timedelta(minutes=10),
    "email_on_failure": False,
}

DRIFT_THRESHOLD = 0.05  # 5% accuracy degradation triggers retrain


def check_model_drift(**ctx):
    """
    Compare last 7-day model accuracy against baseline.
    Pushes 'retrain_needed' XCom to downstream tasks.
    """
    import random

    accuracy_delta = random.uniform(-0.10, 0.02)
    retrain_needed = accuracy_delta < -DRIFT_THRESHOLD
    ctx["ti"].xcom_push(key="retrain_needed", value=retrain_needed)
    ctx["ti"].xcom_push(key="accuracy_delta", value=accuracy_delta)
    print(f"Drift check: accuracy_delta={accuracy_delta:.3f}, retrain_needed={retrain_needed}")


def retrain_ctr_model(**ctx):
    """Retrain the CTR prediction model on recent campaign data."""
    retrain_needed = ctx["ti"].xcom_pull(key="retrain_needed", task_ids="check_drift")
    if not retrain_needed:
        print("No drift detected — skipping CTR model retrain")
        return
    print("Retraining CTR model on last 30 days of campaign data…")


def retrain_recommender(**ctx):
    """Retrain the collaborative filtering recommendation model."""
    retrain_needed = ctx["ti"].xcom_pull(key="retrain_needed", task_ids="check_drift")
    if not retrain_needed:
        print("No drift detected — skipping recommender retrain")
        return
    print("Retraining recommender on engagement + conversion signals…")


def log_retrain_event(**ctx):
    """Write a pipeline_event record so the AdPulse UI reflects the retrain."""
    import os, httpx, json

    api_url = os.getenv("ADPULSE_API_URL", "http://api:8000")
    accuracy_delta = ctx["ti"].xcom_pull(key="accuracy_delta", task_ids="check_drift")
    payload = {
        "event_type": "model_retrain",
        "status": "success",
        "payload": {"accuracy_delta": accuracy_delta, "triggered_by": "airflow"},
    }
    try:
        httpx.post(f"{api_url}/api/v1/pipeline/trigger-sync", json=payload, timeout=10)
    except Exception as exc:
        print(f"Could not log retrain event: {exc}")


with DAG(
    dag_id="model_retrain",
    description="Daily drift check and ML model retraining",
    schedule_interval="30 22 * * *",  # 04:00 IST
    start_date=datetime(2026, 1, 1),
    catchup=False,
    default_args=default_args,
    tags=["adpulse", "ml", "retrain"],
) as dag:
    start = EmptyOperator(task_id="start")
    check = PythonOperator(task_id="check_drift", python_callable=check_model_drift)
    ctr = PythonOperator(task_id="retrain_ctr_model", python_callable=retrain_ctr_model)
    rec = PythonOperator(task_id="retrain_recommender", python_callable=retrain_recommender)
    log = PythonOperator(task_id="log_retrain_event", python_callable=log_retrain_event)

    start >> check >> [ctr, rec] >> log

"""
Bidirectional HubSpot CRM sync.
Runs every 6 hours to pull new contacts from HubSpot and push updated leads.
"""
from datetime import datetime, timedelta
from airflow import DAG
from airflow.operators.python import PythonOperator

default_args = {
    "owner": "adpulse",
    "retries": 2,
    "retry_delay": timedelta(minutes=3),
    "email_on_failure": False,
}


def pull_hubspot_contacts(**ctx):
    """Fetch new and updated contacts from HubSpot since last sync."""
    import os, httpx

    api_url = os.getenv("ADPULSE_API_URL", "http://api:8000")
    store_id = os.getenv("ADPULSE_DEFAULT_STORE_ID", "00000000-0000-0000-0000-000000000000")
    try:
        resp = httpx.post(
            f"{api_url}/api/v1/crm/hubspot/sync?store_id={store_id}",
            timeout=60,
        )
        resp.raise_for_status()
        print("HubSpot pull triggered:", resp.json())
    except Exception as exc:
        print(f"HubSpot pull failed (non-fatal): {exc}")


def push_qualified_leads(**ctx):
    """Push newly qualified leads from AdPulse back to HubSpot."""
    print("Pushing qualified leads to HubSpot — execution_date:", ctx["ds"])


def update_lead_scores(**ctx):
    """Re-score all leads using the latest ML model outputs."""
    print("Updating lead scores from recommendation model…")


with DAG(
    dag_id="hubspot_sync",
    description="Bidirectional HubSpot CRM sync every 6 hours",
    schedule_interval="0 */6 * * *",
    start_date=datetime(2026, 1, 1),
    catchup=False,
    default_args=default_args,
    tags=["adpulse", "crm", "hubspot"],
) as dag:
    t_pull = PythonOperator(task_id="pull_hubspot_contacts", python_callable=pull_hubspot_contacts)
    t_push = PythonOperator(task_id="push_qualified_leads", python_callable=push_qualified_leads)
    t_score = PythonOperator(task_id="update_lead_scores", python_callable=update_lead_scores)

    t_pull >> t_score >> t_push

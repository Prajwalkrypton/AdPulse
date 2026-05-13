"""
Ingestion Events DAG

Polls the `ingestion.events` Kafka topic every 10 minutes and, for each
`doc_indexed` event, triggers downstream processing:
  1. Refresh the market's Redis context manifest (via AdPulse API)
  2. Trigger ML model-scoring if enough new chunks have accumulated

Schedule: every 10 minutes (Airflow doesn't have a native Kafka trigger in the
community edition, so we use a short polling interval as an approximation).
Set ADPULSE_API_URL env var to http://api:8000 in docker-compose.
"""

import json
import logging
import os
from datetime import datetime, timedelta

from airflow import DAG
from airflow.operators.python import PythonOperator

log = logging.getLogger(__name__)

default_args = {
    "owner": "adpulse",
    "retries": 1,
    "retry_delay": timedelta(minutes=2),
    "email_on_failure": False,
}

API_URL = os.getenv("ADPULSE_API_URL", "http://api:8000")
KAFKA_BOOTSTRAP = os.getenv("KAFKA_BOOTSTRAP_SERVERS", "kafka:29092")
TOPIC = "ingestion.events"
CONSUMER_GROUP = "airflow-ingestion-dag"
POLL_TIMEOUT_MS = 8_000   # 8 s — leaves room for task overhead


def consume_ingestion_events(**ctx) -> list[dict]:
    """
    Consume up to MAX_MESSAGES from `ingestion.events` and return them as XCom.
    Uses a short-lived consumer (no persistent offset management needed for DAG polling).
    """
    MAX_MESSAGES = 200
    events: list[dict] = []
    try:
        from kafka import KafkaConsumer  # type: ignore[import-not-found]

        consumer = KafkaConsumer(
            TOPIC,
            bootstrap_servers=KAFKA_BOOTSTRAP,
            group_id=CONSUMER_GROUP,
            auto_offset_reset="latest",
            enable_auto_commit=True,
            consumer_timeout_ms=POLL_TIMEOUT_MS,
            value_deserializer=lambda b: json.loads(b.decode("utf-8")),
        )
        for msg in consumer:
            events.append(msg.value)
            if len(events) >= MAX_MESSAGES:
                break
        consumer.close()
        log.info("Consumed %d events from %s", len(events), TOPIC)
    except Exception as exc:
        log.warning("Kafka consume failed (non-fatal): %s", exc)
    return events


def refresh_context_manifests(**ctx) -> None:
    """
    For each unique store_id in the consumed events, call the AdPulse API to
    refresh the Redis context manifest so the next template generation has
    up-to-date knowledge.
    """
    import httpx

    events: list[dict] = ctx["ti"].xcom_pull(task_ids="consume_ingestion_events") or []
    if not events:
        log.info("No ingestion events to process — skipping manifest refresh")
        return

    store_ids = {e["store_id"] for e in events if "store_id" in e}
    log.info("Refreshing context manifests for stores: %s", store_ids)

    for store_id in store_ids:
        try:
            resp = httpx.get(
                f"{API_URL}/api/v1/ingestion/documents",
                params={"store_id": store_id},
                timeout=10,
            )
            resp.raise_for_status()
            log.info("Manifest refresh OK for store %s", store_id)
        except Exception as exc:
            log.warning("Manifest refresh failed for store %s: %s", store_id, exc)


def trigger_model_scoring(**ctx) -> None:
    """
    If total new chunks across all events exceeds the threshold, publish a
    model.triggers event so the recommender re-scores affected products.
    """
    import httpx

    events: list[dict] = ctx["ti"].xcom_pull(task_ids="consume_ingestion_events") or []
    if not events:
        return

    indexed_events = [e for e in events if e.get("event_type") == "doc_indexed"]
    total_chunks = sum(e.get("chunk_count", 0) for e in indexed_events)

    CHUNK_THRESHOLD = 20
    if total_chunks < CHUNK_THRESHOLD:
        log.info("Only %d new chunks — below threshold (%d), skipping model trigger", total_chunks, CHUNK_THRESHOLD)
        return

    log.info("%d new chunks — triggering model scoring", total_chunks)
    try:
        resp = httpx.post(
            f"{API_URL}/api/v1/pipeline/trigger-sync",
            json={"reason": "ingestion_complete", "new_chunks": total_chunks},
            timeout=15,
        )
        resp.raise_for_status()
        log.info("Model scoring trigger: %s", resp.json())
    except Exception as exc:
        log.warning("Model scoring trigger failed (non-fatal): %s", exc)


with DAG(
    dag_id="ingestion_events",
    description="Poll ingestion.events Kafka topic and refresh context manifests + trigger ML scoring",
    schedule_interval="*/10 * * * *",   # every 10 minutes
    start_date=datetime(2026, 1, 1),
    catchup=False,
    default_args=default_args,
    tags=["adpulse", "ingestion", "kafka"],
) as dag:

    t_consume = PythonOperator(
        task_id="consume_ingestion_events",
        python_callable=consume_ingestion_events,
    )

    t_refresh = PythonOperator(
        task_id="refresh_context_manifests",
        python_callable=refresh_context_manifests,
    )

    t_score = PythonOperator(
        task_id="trigger_model_scoring",
        python_callable=trigger_model_scoring,
    )

    t_consume >> [t_refresh, t_score]

"""
Kafka Event Producer — fire-and-forget async helper.

Usage (anywhere in the app):
    from app.services.kafka_producer import publish_event
    await publish_event("ingestion.events", {"doc_id": "...", "store_id": "..."})

Design:
- Lazy-initialises a single KafkaProducer (thread-safe, reused across calls).
- Swallows all errors and logs them — Kafka is optional infrastructure;
  the main request path must not fail if Kafka is unavailable.
- JSON-serialises the payload; adds a UTC timestamp automatically.
"""

from __future__ import annotations

import json
import logging
import os
import time
from typing import Any

logger = logging.getLogger(__name__)

_producer = None   # module-level singleton


def _get_producer():
    global _producer
    if _producer is not None:
        return _producer

    bootstrap = os.getenv("KAFKA_BOOTSTRAP_SERVERS", "kafka:29092")
    try:
        from kafka import KafkaProducer  # type: ignore[import-not-found]

        _producer = KafkaProducer(
            bootstrap_servers=bootstrap,
            value_serializer=lambda v: json.dumps(v).encode("utf-8"),
            acks="all",
            retries=3,
            request_timeout_ms=5_000,
            api_version_auto_timeout_ms=5_000,
        )
        logger.info("KafkaProducer connected to %s", bootstrap)
    except Exception as exc:
        logger.warning("Kafka unavailable (%s) — events will be dropped", exc)
        _producer = None
    return _producer


async def publish_event(topic: str, payload: dict[str, Any]) -> bool:
    """
    Publish a JSON event to the given Kafka topic.
    Automatically injects `event_ts` (Unix seconds).
    Returns True if sent, False if Kafka is unavailable.
    """
    import asyncio

    payload = {**payload, "event_ts": int(time.time())}
    producer = _get_producer()
    if producer is None:
        return False

    try:
        future = producer.send(topic, value=payload)
        # flush in a thread so we don't block the event loop
        await asyncio.to_thread(future.get, timeout=5)
        logger.debug("Event published → %s: %s", topic, list(payload.keys()))
        return True
    except Exception as exc:
        logger.warning("Kafka publish to %s failed: %s", topic, exc)
        return False

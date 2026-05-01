"""Kafka producer and consumer service."""
import json
from datetime import datetime, timezone
from uuid import uuid4
from kafka import KafkaProducer, KafkaConsumer
from kafka.errors import KafkaError
from app.config import settings
import structlog

logger = structlog.get_logger()


class KafkaService:
    def __init__(self):
        self._producer: KafkaProducer | None = None

    @property
    def producer(self) -> KafkaProducer:
        if self._producer is None:
            self._producer = KafkaProducer(
                bootstrap_servers=settings.kafka_bootstrap_servers,
                value_serializer=lambda v: json.dumps(v).encode("utf-8"),
                key_serializer=lambda k: k.encode("utf-8") if k else None,
                acks="all",
                retries=3,
            )
        return self._producer

    def produce_event(self, topic: str, payload: dict, key: str | None = None) -> bool:
        """Produce a single event to a Kafka topic."""
        event = {
            "event_id": str(uuid4()),
            "timestamp": datetime.now(timezone.utc).isoformat(),
            **payload,
        }
        try:
            future = self.producer.send(topic, value=event, key=key)
            self.producer.flush(timeout=10)
            future.get(timeout=10)
            logger.info("Kafka event produced", topic=topic, event_id=event["event_id"])
            return True
        except KafkaError as e:
            logger.error("Kafka produce failed", topic=topic, error=str(e))
            return False

    def get_consumer(
        self,
        topic: str,
        group_id: str,
        auto_offset_reset: str = "latest",
    ) -> KafkaConsumer:
        """Create and return a Kafka consumer for a topic."""
        return KafkaConsumer(
            topic,
            bootstrap_servers=settings.kafka_bootstrap_servers,
            group_id=group_id,
            value_deserializer=lambda v: json.loads(v.decode("utf-8")),
            auto_offset_reset=auto_offset_reset,
            enable_auto_commit=True,
        )

    def close(self):
        if self._producer:
            self._producer.close()
            self._producer = None

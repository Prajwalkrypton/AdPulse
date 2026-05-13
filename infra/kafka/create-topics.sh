#!/bin/bash
# =============================================================
# AdPulse — Kafka Topic Initialization Script
# Run AFTER Kafka container is healthy:
#   docker-compose exec kafka bash /opt/create-topics.sh
#   OR let the kafka-init service in docker-compose run it
# =============================================================

set -e

KAFKA_BROKER="${KAFKA_BOOTSTRAP_SERVERS:-kafka:29092}"

echo "Waiting for Kafka to be ready at $KAFKA_BROKER ..."
cub kafka-ready -b "$KAFKA_BROKER" 1 60

echo "Creating AdPulse Kafka topics..."

# Raw engagement data from social APIs (high throughput)
kafka-topics --create --if-not-exists \
    --topic engagement.raw \
    --partitions 3 \
    --replication-factor 1 \
    --bootstrap-server "$KAFKA_BROKER"

# Processed engagement features for ML input
kafka-topics --create --if-not-exists \
    --topic engagement.processed \
    --partitions 3 \
    --replication-factor 1 \
    --bootstrap-server "$KAFKA_BROKER"

# Campaign lifecycle events (created, published, paused, completed)
kafka-topics --create --if-not-exists \
    --topic campaign.events \
    --partitions 3 \
    --replication-factor 1 \
    --bootstrap-server "$KAFKA_BROKER"

# Triggers for ML model retraining (low volume, single partition)
kafka-topics --create --if-not-exists \
    --topic model.triggers \
    --partitions 1 \
    --replication-factor 1 \
    --bootstrap-server "$KAFKA_BROKER"

# Ad generation job queue (Celery fallback via Kafka)
kafka-topics --create --if-not-exists \
    --topic ad.generation \
    --partitions 3 \
    --replication-factor 1 \
    --bootstrap-server "$KAFKA_BROKER"

# CRM sync events to HubSpot
kafka-topics --create --if-not-exists \
    --topic crm.sync \
    --partitions 1 \
    --replication-factor 1 \
    --bootstrap-server "$KAFKA_BROKER"

# Knowledge Base ingestion lifecycle events (doc uploaded, chunked, indexed)
kafka-topics --create --if-not-exists \
    --topic ingestion.events \
    --partitions 2 \
    --replication-factor 1 \
    --bootstrap-server "$KAFKA_BROKER"

echo ""
echo "All topics created. Listing:"
kafka-topics --list --bootstrap-server "$KAFKA_BROKER"

echo ""
echo "Topic details:"
kafka-topics --describe --bootstrap-server "$KAFKA_BROKER"

echo ""
echo "Kafka initialization complete."

-- Migration 005: CRM feedback forms + pipeline event log

-- Feedback forms
CREATE TABLE IF NOT EXISTS feedback_forms (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title           TEXT NOT NULL,
    campaign_source TEXT DEFAULT '',
    description     TEXT DEFAULT '',
    fields          JSONB DEFAULT '["name","email","phone","message","social_platform"]',
    submission_count INTEGER DEFAULT 0,
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    updated_at      TIMESTAMPTZ DEFAULT NOW()
);

-- Add missing columns to leads (if not already present)
ALTER TABLE leads ADD COLUMN IF NOT EXISTS phone      TEXT;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS notes      TEXT;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS score      INTEGER DEFAULT 60;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS source     TEXT;

-- Pipeline event log (optional, for durable event history)
CREATE TABLE IF NOT EXISTS pipeline_events (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    node       TEXT NOT NULL,
    action     TEXT NOT NULL,
    meta       JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- RLS
ALTER TABLE feedback_forms ENABLE ROW LEVEL SECURITY;
ALTER TABLE pipeline_events ENABLE ROW LEVEL SECURITY;

-- Service role bypass
CREATE POLICY "service_role_feedback_forms" ON feedback_forms
    USING (auth.role() = 'service_role');

CREATE POLICY "service_role_pipeline_events" ON pipeline_events
    USING (auth.role() = 'service_role');

-- Public read for feedback form schema (so /feedback/:id page loads without auth)
CREATE POLICY "public_read_feedback_forms" ON feedback_forms
    FOR SELECT USING (true);

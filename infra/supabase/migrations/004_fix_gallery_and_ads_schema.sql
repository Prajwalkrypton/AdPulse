-- Migration 004: Fix gallery_items schema mismatch + add generated_ads table
-- Run in Supabase SQL Editor → New query → Paste → Run

-- ── 1. Fix gallery_items: make session_id nullable + add missing columns ───────
ALTER TABLE gallery_items
    ALTER COLUMN session_id DROP NOT NULL;

ALTER TABLE gallery_items
    ADD COLUMN IF NOT EXISTS headline    TEXT,
    ADD COLUMN IF NOT EXISTS label       TEXT DEFAULT 'ai-generated',
    ADD COLUMN IF NOT EXISTS tags        JSONB DEFAULT '[]',
    ADD COLUMN IF NOT EXISTS source      TEXT DEFAULT 'imagen',
    ADD COLUMN IF NOT EXISTS image_prompt TEXT,
    ADD COLUMN IF NOT EXISTS audio_url   TEXT;

-- ── 2. Create generated_ads table (ad variants from ads router) ───────────────
CREATE TABLE IF NOT EXISTS generated_ads (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id       TEXT,
    product_name  TEXT,
    caption       TEXT,
    image_url     TEXT,
    audio_url     TEXT,
    voiceover_url TEXT,
    variant_label TEXT DEFAULT 'A',
    predicted_ctr NUMERIC(6,2),
    created_at    TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_generated_ads_user ON generated_ads(user_id);
CREATE INDEX IF NOT EXISTS idx_generated_ads_created ON generated_ads(created_at DESC);

ALTER TABLE generated_ads ENABLE ROW LEVEL SECURITY;
CREATE POLICY "service_all_generated_ads" ON generated_ads FOR ALL USING (true);

-- ── 3. Create campaign_variants table if missing ──────────────────────────────
CREATE TABLE IF NOT EXISTS campaign_variants (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campaign_id   UUID,
    variant_label TEXT,
    ad_copy       TEXT,
    headline      TEXT,
    cta_text      TEXT,
    predicted_ctr NUMERIC(6,2),
    image_url     TEXT,
    impressions   INTEGER DEFAULT 0,
    clicks        INTEGER DEFAULT 0,
    created_at    TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_campaign_variants_campaign ON campaign_variants(campaign_id);

ALTER TABLE campaign_variants ENABLE ROW LEVEL SECURITY;
CREATE POLICY "service_all_campaign_variants" ON campaign_variants FOR ALL USING (true);

-- ============================================================
-- AdPulse — Initial Database Schema
-- Run this in: Supabase SQL Editor  OR
--              psql -h localhost -U postgres -d adpulse -f 001_initial_schema.sql
-- ============================================================

-- Enable necessary extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================
-- USERS & AUTH (synced from Clerk via webhook)
-- ============================================================
CREATE TABLE IF NOT EXISTS users (
    id                      UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    clerk_id                TEXT UNIQUE NOT NULL,
    email                   TEXT UNIQUE NOT NULL,
    full_name               TEXT,
    avatar_url              TEXT,
    plan                    TEXT DEFAULT 'free' CHECK (plan IN ('free', 'pro', 'enterprise')),
    razorpay_customer_id    TEXT,
    razorpay_subscription_id TEXT,
    onboarding_completed    BOOLEAN DEFAULT FALSE,
    created_at              TIMESTAMPTZ DEFAULT NOW(),
    updated_at              TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- STORES (Business profiles — one user can have multiple)
-- ============================================================
CREATE TABLE IF NOT EXISTS stores (
    id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id     UUID REFERENCES users(id) ON DELETE CASCADE,
    name        TEXT NOT NULL,
    industry    TEXT,
    description TEXT,
    brand_voice TEXT,
    timezone    TEXT DEFAULT 'UTC',
    currency    TEXT DEFAULT 'INR',
    logo_url    TEXT,
    created_at  TIMESTAMPTZ DEFAULT NOW(),
    updated_at  TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- SOCIAL ACCOUNTS (OAuth linked)
-- ============================================================
CREATE TABLE IF NOT EXISTS social_accounts (
    id                      UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id                 UUID REFERENCES users(id) ON DELETE CASCADE,
    store_id                UUID REFERENCES stores(id) ON DELETE CASCADE,
    platform                TEXT NOT NULL CHECK (platform IN ('instagram', 'facebook', 'twitter')),
    platform_user_id        TEXT NOT NULL,
    platform_username       TEXT,
    access_token_encrypted  TEXT,          -- AES-256 encrypted
    refresh_token_encrypted TEXT,          -- AES-256 encrypted
    token_expires_at        TIMESTAMPTZ,
    scopes                  TEXT[],
    last_sync_at            TIMESTAMPTZ,
    is_active               BOOLEAN DEFAULT TRUE,
    created_at              TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE (user_id, platform, platform_user_id)
);

-- ============================================================
-- PRODUCTS
-- ============================================================
CREATE TABLE IF NOT EXISTS products (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    store_id        UUID REFERENCES stores(id) ON DELETE CASCADE,
    sku             TEXT,
    title           TEXT NOT NULL,
    description     TEXT,
    category        TEXT,
    price           DECIMAL(12,2),
    inventory_count INTEGER DEFAULT 0,
    image_urls      TEXT[],
    tags            TEXT[],
    is_active       BOOLEAN DEFAULT TRUE,
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    updated_at      TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- SALES
-- ============================================================
CREATE TABLE IF NOT EXISTS sales (
    id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    product_id  UUID REFERENCES products(id) ON DELETE CASCADE,
    store_id    UUID REFERENCES stores(id) ON DELETE CASCADE,
    quantity    INTEGER NOT NULL,
    amount      DECIMAL(12,2) NOT NULL,
    sale_date   DATE NOT NULL,
    source      TEXT,   -- 'manual', 'csv_import', 'shopify', etc.
    created_at  TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- CAMPAIGNS
-- ============================================================
CREATE TABLE IF NOT EXISTS campaigns (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    store_id        UUID REFERENCES stores(id) ON DELETE CASCADE,
    name            TEXT NOT NULL,
    objective       TEXT CHECK (objective IN ('awareness', 'engagement', 'conversion', 'traffic')),
    status          TEXT DEFAULT 'draft' CHECK (status IN ('draft', 'scheduled', 'active', 'paused', 'completed', 'failed')),
    platforms       TEXT[] NOT NULL,    -- ['instagram', 'facebook', 'twitter']
    budget          DECIMAL(12,2),
    spent           DECIMAL(12,2) DEFAULT 0,
    start_date      TIMESTAMPTZ,
    end_date        TIMESTAMPTZ,
    target_audience JSONB,              -- { age_range, locations, interests, etc. }
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    updated_at      TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- CAMPAIGN VARIANTS (A/B testing)
-- ============================================================
CREATE TABLE IF NOT EXISTS campaign_variants (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    campaign_id         UUID REFERENCES campaigns(id) ON DELETE CASCADE,
    variant_label       TEXT NOT NULL,          -- 'A', 'B', 'C'
    ad_copy             TEXT NOT NULL,
    headline            TEXT,
    cta_text            TEXT,
    image_url           TEXT,
    voiceover_url       TEXT,
    platform_post_ids   JSONB,                  -- { instagram: 'post_123', facebook: 'post_456' }
    predicted_ctr       DECIMAL(6,4),
    actual_ctr          DECIMAL(6,4),
    impressions         INTEGER DEFAULT 0,
    clicks              INTEGER DEFAULT 0,
    conversions         INTEGER DEFAULT 0,
    is_winner           BOOLEAN DEFAULT FALSE,
    created_at          TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- POSTS (published content per social account)
-- ============================================================
CREATE TABLE IF NOT EXISTS posts (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    account_id          UUID REFERENCES social_accounts(id) ON DELETE CASCADE,
    campaign_variant_id UUID REFERENCES campaign_variants(id),
    platform_post_id    TEXT NOT NULL,
    content             TEXT,
    image_url           TEXT,
    posted_at           TIMESTAMPTZ,
    created_at          TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- ENGAGEMENTS (metrics per post, fetched on schedule)
-- ============================================================
CREATE TABLE IF NOT EXISTS engagements (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    post_id         UUID REFERENCES posts(id) ON DELETE CASCADE,
    likes           INTEGER DEFAULT 0,
    comments        INTEGER DEFAULT 0,
    shares          INTEGER DEFAULT 0,
    impressions     INTEGER DEFAULT 0,
    clicks          INTEGER DEFAULT 0,
    reach           INTEGER DEFAULT 0,
    saves           INTEGER DEFAULT 0,
    sentiment_score DECIMAL(4,3),   -- -1.0 to 1.0
    fetched_at      TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- RECOMMENDATIONS (ML-generated insights)
-- ============================================================
CREATE TABLE IF NOT EXISTS recommendations (
    id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    store_id         UUID REFERENCES stores(id) ON DELETE CASCADE,
    rec_type         TEXT CHECK (rec_type IN ('product', 'audience', 'timing', 'budget', 'creative')),
    product_id       UUID REFERENCES products(id),
    payload          JSONB NOT NULL,    -- flexible structure per rec_type
    confidence_score DECIMAL(4,3),
    explanation      TEXT,
    is_accepted      BOOLEAN,
    generated_at     TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- LEADS (CRM — auto-captured from campaigns)
-- ============================================================
CREATE TABLE IF NOT EXISTS leads (
    id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    store_id            UUID REFERENCES stores(id) ON DELETE CASCADE,
    campaign_id         UUID REFERENCES campaigns(id),
    name                TEXT,
    email               TEXT,
    phone               TEXT,
    source_platform     TEXT,
    lifecycle_stage     TEXT DEFAULT 'new' CHECK (lifecycle_stage IN ('new', 'contacted', 'qualified', 'proposal', 'won', 'lost')),
    lead_score          INTEGER DEFAULT 0,
    hubspot_contact_id  TEXT,
    notes               TEXT,
    created_at          TIMESTAMPTZ DEFAULT NOW(),
    updated_at          TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- PIPELINE EVENTS (Kafka event log for audit + UI)
-- ============================================================
CREATE TABLE IF NOT EXISTS pipeline_events (
    id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    event_type    TEXT NOT NULL,    -- 'engagement_sync', 'model_retrain', 'campaign_publish', etc.
    status        TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'completed', 'failed')),
    payload       JSONB,
    error_message TEXT,
    created_at    TIMESTAMPTZ DEFAULT NOW(),
    completed_at  TIMESTAMPTZ
);

-- ============================================================
-- SUBSCRIPTIONS (Razorpay)
-- ============================================================
CREATE TABLE IF NOT EXISTS subscriptions (
    id                      UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id                 UUID REFERENCES users(id) ON DELETE CASCADE,
    razorpay_subscription_id TEXT UNIQUE,
    plan                    TEXT NOT NULL,
    status                  TEXT DEFAULT 'created' CHECK (status IN ('created', 'authenticated', 'active', 'paused', 'cancelled', 'expired')),
    current_period_start    TIMESTAMPTZ,
    current_period_end      TIMESTAMPTZ,
    created_at              TIMESTAMPTZ DEFAULT NOW(),
    updated_at              TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- INDEXES
-- ============================================================
CREATE INDEX IF NOT EXISTS idx_social_accounts_user     ON social_accounts(user_id);
CREATE INDEX IF NOT EXISTS idx_social_accounts_store    ON social_accounts(store_id);
CREATE INDEX IF NOT EXISTS idx_products_store           ON products(store_id);
CREATE INDEX IF NOT EXISTS idx_sales_product_date       ON sales(product_id, sale_date);
CREATE INDEX IF NOT EXISTS idx_campaigns_store_status   ON campaigns(store_id, status);
CREATE INDEX IF NOT EXISTS idx_engagements_post         ON engagements(post_id);
CREATE INDEX IF NOT EXISTS idx_leads_store_stage        ON leads(store_id, lifecycle_stage);
CREATE INDEX IF NOT EXISTS idx_pipeline_events_type     ON pipeline_events(event_type, status);
CREATE INDEX IF NOT EXISTS idx_recommendations_store    ON recommendations(store_id, rec_type);
CREATE INDEX IF NOT EXISTS idx_stores_user              ON stores(user_id);
CREATE INDEX IF NOT EXISTS idx_posts_account            ON posts(account_id);
CREATE INDEX IF NOT EXISTS idx_variants_campaign        ON campaign_variants(campaign_id);

-- ============================================================
-- AUTO-UPDATE updated_at TRIGGER
-- ============================================================
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_users_updated_at
    BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trigger_stores_updated_at
    BEFORE UPDATE ON stores
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trigger_products_updated_at
    BEFORE UPDATE ON products
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trigger_campaigns_updated_at
    BEFORE UPDATE ON campaigns
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trigger_leads_updated_at
    BEFORE UPDATE ON leads
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trigger_subscriptions_updated_at
    BEFORE UPDATE ON subscriptions
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================================
-- ROW LEVEL SECURITY (RLS)
-- NOTE: For Supabase + Clerk JWT, use the service role key
-- from FastAPI (bypasses RLS). Client-side RLS below uses
-- Supabase's built-in auth; Clerk JWT integration requires
-- configuring the JWT secret in Supabase Auth settings.
-- ============================================================
ALTER TABLE users             ENABLE ROW LEVEL SECURITY;
ALTER TABLE stores            ENABLE ROW LEVEL SECURITY;
ALTER TABLE products          ENABLE ROW LEVEL SECURITY;
ALTER TABLE campaigns         ENABLE ROW LEVEL SECURITY;
ALTER TABLE leads             ENABLE ROW LEVEL SECURITY;
ALTER TABLE social_accounts   ENABLE ROW LEVEL SECURITY;
ALTER TABLE recommendations   ENABLE ROW LEVEL SECURITY;
ALTER TABLE pipeline_events   ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscriptions     ENABLE ROW LEVEL SECURITY;

-- Basic self-access policies
CREATE POLICY "users_select_own" ON users
    FOR SELECT USING (clerk_id = auth.jwt()->>'sub');

CREATE POLICY "users_update_own" ON users
    FOR UPDATE USING (clerk_id = auth.jwt()->>'sub');

-- Store-level access (users access their own stores)
CREATE POLICY "stores_select_own" ON stores
    FOR ALL USING (
        user_id = (SELECT id FROM users WHERE clerk_id = auth.jwt()->>'sub' LIMIT 1)
    );

CREATE POLICY "campaigns_select_own" ON campaigns
    FOR ALL USING (
        store_id IN (
            SELECT s.id FROM stores s
            JOIN users u ON s.user_id = u.id
            WHERE u.clerk_id = auth.jwt()->>'sub'
        )
    );

CREATE POLICY "products_select_own" ON products
    FOR ALL USING (
        store_id IN (
            SELECT s.id FROM stores s
            JOIN users u ON s.user_id = u.id
            WHERE u.clerk_id = auth.jwt()->>'sub'
        )
    );

CREATE POLICY "leads_select_own" ON leads
    FOR ALL USING (
        store_id IN (
            SELECT s.id FROM stores s
            JOIN users u ON s.user_id = u.id
            WHERE u.clerk_id = auth.jwt()->>'sub'
        )
    );

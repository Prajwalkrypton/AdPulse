-- Migration 003: Twitter Analytics Storage
-- Run in Supabase SQL Editor → New query → Paste → Run

-- ── Analysis snapshots (one row per pipeline run) ─────────────────────────────
CREATE TABLE IF NOT EXISTS twitter_analyses (
    id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    profile_username     TEXT NOT NULL,
    ran_at               TIMESTAMPTZ NOT NULL DEFAULT now(),
    tweet_count          INTEGER DEFAULT 0,
    total_likes          INTEGER DEFAULT 0,
    total_retweets       INTEGER DEFAULT 0,
    total_replies        INTEGER DEFAULT 0,
    avg_engagement       NUMERIC(10,2) DEFAULT 0,
    sentiment_overview   TEXT,
    engagement_insights  TEXT,
    audience_sentiment   TEXT,
    best_posting_strategy TEXT,
    key_themes           JSONB DEFAULT '[]',
    recommendations      JSONB DEFAULT '[]',
    trending_topics      JSONB DEFAULT '[]',
    minio_path           TEXT,
    raw_analysis_json    JSONB
);

-- ── Individual tweets (upserted each scrape run) ──────────────────────────────
CREATE TABLE IF NOT EXISTS twitter_tweets (
    id                     TEXT PRIMARY KEY,
    analysis_id            UUID REFERENCES twitter_analyses(id) ON DELETE SET NULL,
    username               TEXT NOT NULL,
    text                   TEXT,
    likes                  INTEGER DEFAULT 0,
    retweets               INTEGER DEFAULT 0,
    replies                INTEGER DEFAULT 0,
    tweet_url              TEXT,
    comment_count          INTEGER DEFAULT 0,
    comment_sentiment      TEXT,
    comment_sentiment_json JSONB,
    scraped_at             TIMESTAMPTZ DEFAULT now()
);

-- ── Comments scraped per tweet ────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS twitter_comments (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tweet_id   TEXT REFERENCES twitter_tweets(id) ON DELETE CASCADE,
    username   TEXT,
    text       TEXT,
    scraped_at TIMESTAMPTZ DEFAULT now()
);

-- ── Indexes ───────────────────────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_tw_analyses_ran_at   ON twitter_analyses(ran_at DESC);
CREATE INDEX IF NOT EXISTS idx_tw_analyses_username ON twitter_analyses(profile_username);
CREATE INDEX IF NOT EXISTS idx_tw_tweets_analysis   ON twitter_tweets(analysis_id);
CREATE INDEX IF NOT EXISTS idx_tw_tweets_username   ON twitter_tweets(username);
CREATE INDEX IF NOT EXISTS idx_tw_tweets_scraped    ON twitter_tweets(scraped_at DESC);
CREATE INDEX IF NOT EXISTS idx_tw_comments_tweet    ON twitter_comments(tweet_id);

-- ── Row-level security (service_role bypasses automatically) ──────────────────
ALTER TABLE twitter_analyses ENABLE ROW LEVEL SECURITY;
ALTER TABLE twitter_tweets   ENABLE ROW LEVEL SECURITY;
ALTER TABLE twitter_comments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "service_all_analyses" ON twitter_analyses FOR ALL USING (true);
CREATE POLICY "service_all_tweets"   ON twitter_tweets   FOR ALL USING (true);
CREATE POLICY "service_all_comments" ON twitter_comments FOR ALL USING (true);

-- ============================================================
-- AdPulse — Creative Platform Schema (Phase 2)
-- Run in Supabase SQL Editor after 001_initial_schema.sql
-- ============================================================

-- Enable pgvector for semantic search
CREATE EXTENSION IF NOT EXISTS vector;

-- ============================================================
-- CONTENT CHUNKS (vector store, market-scoped)
-- market_id = store UUID, source_id = ingested document UUID
-- ============================================================
CREATE TABLE IF NOT EXISTS content_chunks (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    source_id   TEXT NOT NULL,          -- doc_id from ingested_documents
    market_id   TEXT NOT NULL,          -- store_id (UUID as text)
    chunk_text  TEXT,
    embedding   vector(768),            -- text-embedding-004 (768-dim)
    metadata    JSONB,
    created_at  TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_content_chunks_market
    ON content_chunks(market_id);

CREATE INDEX IF NOT EXISTS idx_content_chunks_source
    ON content_chunks(source_id);

CREATE INDEX IF NOT EXISTS idx_content_chunks_embedding
    ON content_chunks USING ivfflat (embedding vector_cosine_ops)
    WITH (lists = 100);

-- RPC: cosine similarity search scoped by market_id
CREATE OR REPLACE FUNCTION match_content_chunks(
    query_embedding vector(768),
    market_id_filter text,
    match_count int DEFAULT 10,
    source_id_filter text DEFAULT NULL
)
RETURNS TABLE (
    id          uuid,
    source_id   text,
    market_id   text,
    chunk_text  text,
    metadata    jsonb,
    similarity  float
)
LANGUAGE plpgsql
AS $$
BEGIN
    RETURN QUERY
    SELECT
        cc.id,
        cc.source_id,
        cc.market_id,
        cc.chunk_text,
        cc.metadata,
        1 - (cc.embedding <=> query_embedding) AS similarity
    FROM content_chunks cc
    WHERE
        cc.market_id = market_id_filter
        AND (source_id_filter IS NULL OR cc.source_id = source_id_filter)
        AND cc.embedding IS NOT NULL
    ORDER BY cc.embedding <=> query_embedding
    LIMIT match_count;
END;
$$;

-- ============================================================
-- TEMPLATES (AI-generated ad templates, market-scoped)
-- ============================================================
CREATE TABLE IF NOT EXISTS templates (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    market_id       TEXT NOT NULL,
    brief_hash      TEXT NOT NULL,          -- SHA256 of brief for cache key
    brief_text      TEXT,
    variants        JSONB NOT NULL,         -- array of template variant objects
    generated_by    TEXT DEFAULT 'gemini',
    chunk_count     INT DEFAULT 0,          -- how many RAG chunks used
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    expires_at      TIMESTAMPTZ DEFAULT NOW() + INTERVAL '1 hour'
);

CREATE INDEX IF NOT EXISTS idx_templates_market
    ON templates(market_id, brief_hash);

CREATE INDEX IF NOT EXISTS idx_templates_expires
    ON templates(expires_at);

-- ============================================================
-- WORKFLOW SESSIONS (step-by-step guided flow)
-- ============================================================
CREATE TABLE IF NOT EXISTS workflow_sessions (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    market_id       TEXT NOT NULL,
    user_id         TEXT,
    current_step    TEXT NOT NULL DEFAULT 'market_select',
    completed_steps TEXT[] DEFAULT '{}',
    session_data    JSONB DEFAULT '{}',     -- per-step data (brief, selected template, etc.)
    status          TEXT DEFAULT 'active' CHECK (status IN ('active', 'completed', 'abandoned')),
    created_at      TIMESTAMPTZ DEFAULT NOW(),
    updated_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_workflow_sessions_market
    ON workflow_sessions(market_id);

CREATE INDEX IF NOT EXISTS idx_workflow_sessions_user
    ON workflow_sessions(user_id);

CREATE TRIGGER trigger_workflow_sessions_updated_at
    BEFORE UPDATE ON workflow_sessions
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================================
-- GALLERY ITEMS (generated ad images, market + session scoped)
-- ============================================================
CREATE TABLE IF NOT EXISTS gallery_items (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id      TEXT NOT NULL,
    market_id       TEXT NOT NULL,
    image_url       TEXT,
    minio_path      TEXT,                   -- raw MinIO path for regenerating presigned URLs
    template_id     UUID REFERENCES templates(id) ON DELETE SET NULL,
    metadata        JSONB DEFAULT '{}',     -- {headline, subtext, cta, platform, ...}
    created_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_gallery_items_session
    ON gallery_items(session_id);

CREATE INDEX IF NOT EXISTS idx_gallery_items_market
    ON gallery_items(market_id);

-- ============================================================
-- RLS — service role bypasses all; add policies as needed
-- ============================================================
ALTER TABLE content_chunks      ENABLE ROW LEVEL SECURITY;
ALTER TABLE templates           ENABLE ROW LEVEL SECURITY;
ALTER TABLE workflow_sessions   ENABLE ROW LEVEL SECURITY;
ALTER TABLE gallery_items       ENABLE ROW LEVEL SECURITY;

-- Service-role bypass (FastAPI uses service role key — no RLS block)
CREATE POLICY "service_bypass_content_chunks"   ON content_chunks       USING (true);
CREATE POLICY "service_bypass_templates"        ON templates            USING (true);
CREATE POLICY "service_bypass_workflow"         ON workflow_sessions    USING (true);
CREATE POLICY "service_bypass_gallery"          ON gallery_items        USING (true);

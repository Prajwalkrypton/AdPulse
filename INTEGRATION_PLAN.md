# AdPulse — Full Integration Plan

> **Date:** 2026-05-09  
> **Scope:** End-to-end integration from knowledge ingestion → ad generation → gallery → Twitter post → analytics feedback loop

---

## Current State Snapshot

| Module | Location | Status |
|---|---|---|
| Ad Studio (copy variants) | `dashboard.ads.tsx` + `routers/ads.py` | Working, isolated |
| Ad Creator (image gen) | `dashboard.ad_creator.tsx` + `routers/images.py` | Working, no product context |
| Gallery | `dashboard.gallery.tsx` + `routers/ads.py#gallery` | Working, Twitter post is DRY-RUN |
| Twitter Analytics | `dashboard.twitter_analytics.tsx` + `routers/twitter_analytics.py` | Working, isolated from campaigns |
| Gemini Service | `services/gemini_service.py` | Working, no KG context |
| AI Analyzer (Groq) | `services/ai_analyzer.py` | Working for tweets |
| ML Recommender | `ml/recommender.py` | Exists, not wired to anything |
| Product model | `models/products.py` | CRUD only, no embeddings |
| **Ingestion Service** | — | **Does not exist** |
| **Knowledge Graph** | — | **Does not exist** |

---

## Target Architecture (Full Flow)

```
[User uploads: PDFs / Images / Text / URLs]
              │
              ▼
  ┌─────────────────────────┐
  │  1. INGESTION SERVICE   │  ← NEW
  │  Extract → Chunk → Embed│
  └───────────┬─────────────┘
              │  vectors + entities
              ▼
  ┌─────────────────────────┐
  │  2. KNOWLEDGE GRAPH     │  ← NEW
  │  Supabase pgvector +    │
  │  entity relationship    │
  └───────────┬─────────────┘
              │  semantic context
              ▼
  ┌─────────────────────────┐
  │  3. RECOMMENDATION      │  ← ENHANCE existing ml/recommender.py
  │  ENGINE                 │
  │  Brand voice + audience │
  │  + competitor insights  │
  └───────────┬─────────────┘
              │  enriched prompt
              ▼
  ┌─────────────────────────┐
  │  4. GEMINI AD           │  ← ENHANCE existing gemini_service.py
  │  GENERATION             │
  │  Copy + Image (Imagen)  │
  └───────────┬─────────────┘
              │  ad creative
              ▼
  ┌─────────────────────────┐
  │  5. GALLERY             │  ← ENHANCE existing gallery.tsx
  │  Manage generated ads   │
  └───────────┬─────────────┘
              │  user approves + posts
              ▼
  ┌─────────────────────────┐
  │  6. TWITTER POSTING     │  ← WIRE existing social/twitter.py
  │  Real post (not DRY-RUN)│
  └───────────┬─────────────┘
              │  post id / url
              ▼
  ┌─────────────────────────┐
  │  7. TWITTER ANALYTICS   │  ← ENHANCE existing twitter_analytics.tsx
  │  Engagement + sentiment │
  │  Customer interactions  │
  │  Feedback → next gen    │
  └─────────────────────────┘
```

---

## Phase 1 — Knowledge Ingestion Service (NEW)

**Goal:** Accept company/product materials and build a queryable knowledge store.

### 1.1 Backend — Ingestion Router + Service

**New file:** `backend/app/routers/ingestion.py`

```
POST /api/v1/ingestion/upload
  Body: multipart/form-data
  Fields:
    - files: List[UploadFile]  (PDF, PNG, JPG, TXT, DOCX)
    - product_id: Optional[UUID]
    - store_id: UUID
    - doc_type: "brand_guide" | "product_sheet" | "competitor" | "creative_brief"

POST /api/v1/ingestion/text
  Body: { text: str, doc_type: str, product_id: UUID, store_id: UUID }

GET  /api/v1/ingestion/status/{job_id}
GET  /api/v1/ingestion/documents?store_id=&product_id=
DELETE /api/v1/ingestion/document/{doc_id}
```

**New file:** `backend/app/services/ingestion_service.py`

Processing pipeline per uploaded file:
1. **Extract text**
   - PDF → `pypdf` (extract pages as chunks)
   - Image → Gemini Vision multimodal (`gemini-2.5-flash` with image part) → text description + extracted text
   - DOCX → `python-docx`
   - Plain text → direct
2. **Chunk** — sliding window 512 tokens, 64 token overlap
3. **Embed** — `text-embedding-004` via Google GenAI SDK
4. **Store** — Supabase table `knowledge_chunks` with pgvector column

**New Supabase table:** `knowledge_chunks`
```sql
id          uuid primary key
store_id    uuid references stores(id)
product_id  uuid references products(id) nullable
doc_id      uuid  -- groups chunks from same file
doc_type    text
chunk_text  text
embedding   vector(768)
metadata    jsonb  -- { filename, page, entity_type, ... }
created_at  timestamptz
```

**New Supabase table:** `ingested_documents`
```sql
id          uuid primary key
store_id    uuid
product_id  uuid nullable
filename    text
doc_type    text
status      text  -- "processing" | "done" | "failed"
chunk_count int
created_at  timestamptz
```

### 1.2 Frontend — Ingestion Page

**New file:** `adpulse-webapp/src/routes/dashboard.ingestion.tsx`

UI sections:
- **Upload zone** — drag-and-drop, accepts PDF/image/text, shows progress bar per file
- **Document library** — table of ingested docs (filename, type, product, date, chunk count, delete)
- **Knowledge preview** — after upload, show extracted key entities (product name, features, price, taglines, brand voice keywords)

Add to sidebar in `dashboard.tsx`:
```tsx
{ to: "/dashboard/ingestion", label: "Knowledge Base", Icon: Database }
```
Insert above "Ad Studio".

---

## Phase 2 — Knowledge Graph Retrieval + Recommendation Engine

**Goal:** When generating an ad, retrieve relevant context from the knowledge store.

### 2.1 Enhance `ml/recommender.py`

Add `build_product_context(product_id, store_id, query) -> dict`:
1. Embed `query` (e.g. "summer skincare campaign targeting millennials")
2. Vector search `knowledge_chunks` for top-k semantically similar chunks
3. Return structured context:
   ```python
   {
     "brand_voice": "...",
     "key_features": [...],
     "target_audience": "...",
     "unique_selling_points": [...],
     "competitor_insights": [...],
     "suggested_tone": "energetic | professional | playful",
     "raw_chunks": [...]
   }
   ```

**New endpoint:** `GET /api/v1/recommendations/product-context?product_id=&query=`

### 2.2 Enhance `services/gemini_service.py`

Add `generate_ad_copy_from_context(product_name, context: dict) -> str`:
- Inject knowledge graph context into the system prompt
- Include brand voice, USPs, audience, tone in the LLM prompt
- This replaces the bare `product_name + description` prompt

Add `generate_image_prompt_from_context(product_name, context: dict) -> str`:
- Use Gemini to first write an optimized Imagen prompt based on context
- Chain: context → prompt writer → Imagen

---

## Phase 3 — Enhanced Ad Generation Pipeline

**Goal:** Wire ingestion → KG → generation into a single cohesive flow.

### 3.1 Update `routers/ads.py`

Modify `POST /api/v1/ads/generate` to optionally accept `use_knowledge_base: bool = True`:
1. If `use_knowledge_base` and `product_id` provided → fetch context from recommender
2. Pass context to enhanced `generate_ad_copy_from_context`
3. Build Imagen prompt via `generate_image_prompt_from_context`
4. Rest of pipeline unchanged (upload to Supabase, save variant)

### 3.2 Update Ad Studio UI (`dashboard.ads.tsx`)

- Add a **Knowledge Base toggle** — when enabled, queries the KG for the selected product
- Show a collapsible "Context used" panel below the form with the KG-extracted brand voice, USPs, and tone
- Pass `use_knowledge_base: true` in the generate request body

### 3.3 Update Ad Creator UI (`dashboard.ad_creator.tsx`)

- Add product selector dropdown (fetches from `useProducts()`)
- When product is selected, auto-populate prompt with KG-enriched description
- Show "AI-enhanced with Knowledge Base" badge when context is used

---

## Phase 4 — Gallery Completion

**Goal:** Gallery becomes the central hub where approved ads are managed and scheduled.

### 4.1 Backend — Gallery Endpoint Fixes

Current: `api.publishAd(adId)` calls backend but is marked DRY-RUN.

Fix `routers/ads.py#publish_ad`:
- Wire to `services/social/twitter.py` — make actual API call using stored Twitter OAuth tokens
- Return `{ success, tweet_id, tweet_url, platform_username }`
- Store published tweet ID in `campaign_variants` table (new column `twitter_tweet_id`)

Add gallery filter/sort endpoints:
```
GET /api/v1/ads/gallery?status=all|published|draft&product_id=&limit=&offset=
```

### 4.2 Frontend Gallery (`dashboard.gallery.tsx`)

Add:
- **Filter bar** — by product, status (draft/published), date range
- **Status badge** — "Published" (green) / "Draft" (gray) per card, shows tweet URL if published
- **Schedule post** button — date/time picker, calls new `POST /api/v1/ads/{id}/schedule`
- **View analytics** link — deep-links to Twitter Analytics page pre-filled with the tweet URL

---

## Phase 5 — Twitter Posting (Real, not DRY-RUN)

**Goal:** Actual OAuth-authenticated Twitter posting.

### 5.1 Backend — Twitter OAuth + Posting

**New file:** `backend/app/services/social/twitter_oauth.py`
- Store OAuth 2.0 tokens per user in Supabase `user_social_accounts` table
- `POST /api/v1/auth/twitter/connect` → redirect to Twitter OAuth flow
- `GET /api/v1/auth/twitter/callback` → exchange code, store tokens
- `GET /api/v1/auth/twitter/status` → check if connected

Fix `services/social/twitter.py`:
- Use stored tokens (not hardcoded)
- Post image + caption to Twitter v2 API (`/2/tweets` + media upload)
- Return tweet URL

**New Supabase table:** `user_social_accounts`
```sql
id          uuid primary key
user_id     text  -- Clerk user_id
platform    text  -- "twitter"
access_token      text (encrypted)
refresh_token     text (encrypted)
username    text
connected_at timestamptz
```

### 5.2 Frontend — Connect Twitter UI

Add to `dashboard.settings.tsx`:
- "Connected Accounts" section
- Twitter connect/disconnect button (calls OAuth flow)
- Shows connected username when linked

---

## Phase 6 — Twitter Analytics Enhancement

**Goal:** Connect analytics to campaigns, track customer interactions, close the feedback loop.

### 6.1 Backend Enhancements

**Update `routers/twitter_analytics.py`:**

Add campaign-linked analysis:
```
POST /api/v1/twitter/analyze-campaign
  Body: { campaign_id: UUID, tweet_ids: list[str] }
  → fetches metrics for specific posted tweets, stores in DB
```

Add customer interaction tracking:
```
GET  /api/v1/twitter/interactions?campaign_id=
  → returns replies/mentions/DMs mentioning campaign hashtag
```

Add performance snapshot storage in Supabase:
```sql
-- table: tweet_analytics_snapshots
id           uuid
campaign_id  uuid
tweet_id     text
product_id   uuid
likes        int
retweets     int
replies      int
impressions  int
sentiment    text
snapped_at   timestamptz
```

### 6.2 Frontend Analytics UI (`dashboard.twitter_analytics.tsx`)

Redesign into two tabs:

**Tab 1: Competitor / Market Research** (current behavior)
- Search by term/hashtag/user
- Scrapes public tweets
- Shows Groq-powered AI insights

**Tab 2: My Campaigns** (new)
- Dropdown: select a campaign
- Shows all tweets posted from Gallery for that campaign
- Per-tweet: likes, retweets, replies over time (sparkline chart)
- Aggregate sentiment of replies (using existing `analyze_comments`)
- **Customer Interactions panel** — list of reply threads, sorted by engagement
- **Feedback loop card** — AI summary: "Based on top-performing tweets, your next ad should focus on X"
  - This summary is stored and surfaced in the Ad Studio when generating the next batch

---

## Phase 7 — Sidebar + Navigation Updates

Update `dashboard.tsx` nav items:

```tsx
const navItems = [
  { to: "/dashboard",             label: "Overview",        Icon: Home,        exact: true },
  { to: "/dashboard/ingestion",   label: "Knowledge Base",  Icon: Database },   // NEW — Phase 1
  { to: "/dashboard/campaigns",   label: "Campaigns",       Icon: Megaphone },
  { to: "/dashboard/ads",         label: "Ad Studio",       Icon: Sparkles },
  { to: "/dashboard/ad_creator",  label: "Image Creator",   Icon: ImageIcon },
  { to: "/dashboard/gallery",     label: "Gallery",         Icon: Grid },
  { to: "/dashboard/products",    label: "Products",        Icon: Package },
  { to: "/dashboard/analytics",   label: "Analytics",       Icon: BarChart3 },
  { to: "/dashboard/twitter_analytics", label: "X Analytics", Icon: Twitter },  // RENAME
  { to: "/dashboard/crm",         label: "CRM / Leads",     Icon: Users },
  { to: "/dashboard/pipeline",    label: "Pipeline",        Icon: GitBranch },
  { to: "/dashboard/billing",     label: "Billing",         Icon: CreditCard },
  { to: "/dashboard/settings",    label: "Settings",        Icon: Settings },
];
```

---

## Implementation Order (Priority)

| # | Task | Effort | Dependency |
|---|---|---|---|
| 1 | Ingestion backend (extract + embed + store) | Large | None |
| 2 | Ingestion frontend upload UI | Medium | Task 1 |
| 3 | KG retrieval + recommender enhancement | Medium | Task 1 |
| 4 | Gemini service context injection | Small | Task 3 |
| 5 | Ad Studio KG toggle | Small | Tasks 2-4 |
| 6 | Twitter OAuth + real posting | Medium | None |
| 7 | Gallery: status badges + schedule | Small | Task 6 |
| 8 | Settings: connect Twitter account | Small | Task 6 |
| 9 | Twitter Analytics Tab 2 (My Campaigns) | Medium | Tasks 6-7 |
| 10 | Feedback loop: analytics → Ad Studio | Medium | Task 9 |
| 11 | Sidebar update + routing | Small | All above |

---

## New Python Dependencies

```
# ingestion
pypdf>=4.0
python-docx>=1.1
pillow>=10.0  # already present
numpy>=1.26   # for embedding math

# twitter oauth
tweepy>=4.14  # v2 API support

# vector search (if not using pgvector REST)
# supabase already supports pgvector via .rpc()
```

## New Frontend Dependencies

```bash
# none strictly required; use existing:
# - @tanstack/react-query (already present)
# - lucide-react (already present) — add Database, Grid, Twitter icons
# - react-dropzone (add for upload zone)
bun add react-dropzone
```

---

## Key Design Decisions

1. **pgvector over a separate graph DB** — Supabase already has pgvector; no extra infra for MVP. True graph (Neo4j) can be added later if relationship traversal matters.

2. **Gemini for both extraction and generation** — Use `gemini-2.5-flash` with multimodal input for PDF image pages and brand guide screenshots; same SDK already in use.

3. **Ingestion is async** — File uploads return a `job_id` immediately; frontend polls `/ingestion/status/{job_id}`. Use FastAPI `BackgroundTasks` (no Celery needed for MVP).

4. **Twitter posting gated on OAuth** — Gallery "Post to Twitter" button shows "Connect Twitter" if not linked, "Post" if linked. No posting without real tokens.

5. **Feedback loop is surfaced, not automated** — The AI summary in Tab 2 is shown to the user in Ad Studio as a suggestion card, not automatically injected into prompts. User decides.

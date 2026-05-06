# P2 — AI Generation & ML — Change Log
> For merge reference. Lists every file and function touched during P2 implementation.

---

## New Files Created

| File | Purpose |
|---|---|
| `backend/app/scripts/__init__.py` | Package marker |
| `backend/app/scripts/seed_demo_variants.py` | Pre-cache 5 demo variants in Supabase |

---

## Modified Files & Functions

### `backend/app/services/gemini_service.py`
| Function | Change |
|---|---|
| `GeminiService.__init__` | Added `# type: ignore[attr-defined]` on genai stubs |
| `_parse_ad_variants` | Renamed ambiguous `l` → `line` |
| `generate_ad_image` | **Full rewrite** — uses `ImageGenerationModel("imagen-3.0-generate-002")`, extracts bytes, uploads to Supabase `ad-creatives` bucket, returns public URL |
| `generate_voiceover` | **Full rewrite** — uses `gTTS`, uploads MP3 to Supabase `voiceovers` bucket, returns public URL; placeholder on failure |

### `backend/app/services/groq_service.py`
| Function | Change |
|---|---|
| `analyze_sentiment` | Return type `float` → `dict {sentiment, confidence}` |
| `chat_response` | `cast(Any, messages)` to fix Groq SDK type |
| `quick_analysis` | `cast(Any, [...])` to fix Groq SDK type |

### `backend/app/ml/sentiment.py`
| Function | Change |
|---|---|
| `analyze_sentiment` | Return type `float` → `dict {sentiment, confidence}` |
| `batch_analyze` | Return type `list[float]` → `list[dict]` |
| `BERTSentimentModel.predict` | Return type `float` → `dict` |

### `backend/app/ml/ctr_model.py`
| Function | Change |
|---|---|
| `predict_ctr` | No logic change — now actively called by ads router and recommender |

### `backend/app/ml/recommender.py`
| Function | Change |
|---|---|
| `generate_recommendations` | Orchestrates full pipeline: rule-based → CTR score → Groq enhance → DB insert |
| `_rule_based_recommendations` | Returns `(recs, products)` tuple; inventory-tier logic (>100 / >50 / <50); CTR + price factor blended score |
| `_groq_enhance_recommendations` *(new)* | Groq rewrites explanation per rec; scores urgency×impact (0–1); blends 60% CTR + 40% Groq; re-sorts final list |

### `backend/app/models/ads.py`
| Model | Change |
|---|---|
| `AdGenerateRequest` | Added `campaign_id: Optional[UUID] = None` |
| `AdVariant` | Added `image_url: Optional[str] = None` |

### `backend/app/routers/ads.py`
| Function | Change |
|---|---|
| `generate_ad` | Mock path: added realistic `predicted_ctr` values (3.6/4.2/5.1). Real path: added CTR scoring per variant via `predict_ctr()`, added DB insert to `campaign_variants` when `campaign_id` provided |
| `generate_image` *(new)* | `POST /ads/generate-image` — fetches product, calls `generate_ad_image()`, returns URL |
| `generate_voiceover` | No logic change — now calls real `generate_voiceover()` instead of stub |

### `backend/app/routers/recommendations.py`
| Function | Change |
|---|---|
| `get_recommendations` | Added fallback: if DB returns empty, calls `generate_recommendations()` to generate fresh recs |

### `backend/app/routers/analytics.py`
| Function | Change |
|---|---|
| `get_analytics_overview` | Added `# type: ignore[call-overload]` on count param |
| `get_campaign_analytics` | Full rewrite — runs `analyze_sentiment()` on each variant's ad copy; returns per-variant sentiment + aggregate summary; Redis-cached 30 min |
| `analyze_sentiment_endpoint` *(new)* | `POST /analytics/sentiment` — Groq-powered sentiment on any text; MD5-keyed Redis cache |
| `analyze_sentiment_batch` *(new)* | `POST /analytics/sentiment/batch` — up to 50 texts; returns per-text + aggregate summary |

### `backend/app/routers/campaigns.py`
| Import | Change |
|---|---|
| removed `CampaignResponse` | Was unused |
| `list_campaigns` | Added `# type: ignore[call-overload]` on count param |

### `backend/app/routers/products.py`
| Import | Change |
|---|---|
| removed `ProductResponse` | Was unused |
| `list_products` | Added `# type: ignore[call-overload]` on count param |

### `backend/app/routers/images.py`
| Function | Change |
|---|---|
| `generate_image` | `req.style or "product_showcase"` to handle `Optional[str]` |

### `backend/app/services/hubspot_service.py`
| Function | Change |
|---|---|
| `sync_contacts` | Added `if supabase is None` early-return |
| `fetch_pipeline` | Added `if supabase is None` early-return; renamed `l` → `lead` |
| `create_contact` | Added `# type: ignore[union-attr]` on `response.id` |

### `backend/app/tasks/ad_generation.py`
| Function | Change |
|---|---|
| `generate_ad_variants_task` | Added `supabase is None` guard before try block |

### `backend/app/tasks/engagement_sync.py`
| Function | Change |
|---|---|
| `sync_all_accounts` | Added `supabase is None` early-return |
| `sync_single_account` | Added `supabase is None` early-return |
| `refresh_recommendations` | Added `supabase is None` early-return |
| `.delay()` calls | Added `# type: ignore[attr-defined]` |

### `backend/app/ml/forecaster.py`
| Function | Change |
|---|---|
| `forecast_demand` | Added `supabase is None` early-return |

### `backend/app/ml/recommender.py`
| Function | Change |
|---|---|
| `generate_recommendations` | Added `supabase is None` guard |
| `_rule_based_recommendations` | Added `supabase is None` guard + `predict_ctr()` scoring |

### `backend/requirements.txt`
| Change |
|---|
| Added `gtts` (Google Text-to-Speech for voiceover) |

### `adpulse-webapp/src/routes/dashboard.ads.tsx`
| Change |
|---|
| `products.map` callback: explicit `p: any, i: number` types |

---

## API Endpoints Added (P2)

| Method | Path | Description |
|---|---|---|
| `POST` | `/api/v1/ads/generate-image` | Generate ad image via Gemini Imagen |
| `POST` | `/api/v1/analytics/sentiment` | Groq sentiment analysis on any text |
| `POST` | `/api/v1/analytics/sentiment/batch` | Batch sentiment for up to 50 texts |

## API Endpoints Changed (P2)

| Method | Path | What changed |
|---|---|---|
| `POST` | `/api/v1/ads/generate` | Now returns `predicted_ctr` per variant; saves to DB if `campaign_id` provided |
| `POST` | `/api/v1/ads/generate-voiceover` | Now generates real audio via gTTS + Supabase upload |
| `GET` | `/api/v1/recommendations/{store_id}` | Generates fresh recs if DB empty; Groq-enhanced explanations + blended scoring |
| `GET` | `/api/v1/analytics/campaign/{id}` | Now returns per-variant sentiment + aggregate sentiment summary |

---

## Seed Script
```
cd backend/
python -m app.scripts.seed_demo_variants
```

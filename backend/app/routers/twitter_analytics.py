from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from typing import List
from datetime import datetime, timezone
import asyncio
import json
import logging

logger = logging.getLogger(__name__)

from app.config import settings
from app.db.supabase_client import supabase
from app.db.redis_client import redis_client
from app.services.clerk_auth import get_current_user
from app.services.social.twitter import TwitterConnector
from app.services.ai_analyzer import TweetAIAnalyzer
from app.utils.user_identity import resolve_internal_user_id


router = APIRouter(prefix="/twitter", tags=["Twitter Analytics"])

class AnalyzeRequest(BaseModel):
    max_tweets: int = 5

class AnalysisResponse(BaseModel):
    profile: dict
    audience: dict
    tweets: List[dict]
    analysis: dict


class CaptionRequest(BaseModel):
    topic: str = ""
    analysis: dict
    tweets: List[dict] = []
    tone: str = "professional"


class CaptionResponse(BaseModel):
    caption: str
    hashtags: List[str] = []
    cta: str = ""
    posting_note: str = ""


class PublishRequest(BaseModel):
    content: str
    image_url: str | None = None


def _linked_twitter_account(current_user_id: str) -> dict:
    resolved_user_id = resolve_internal_user_id(current_user_id)
    result = (
        supabase.table("social_accounts")
        .select("*")
        .eq("user_id", resolved_user_id)
        .eq("platform", "twitter")
        .eq("is_active", True)
        .limit(1)
        .execute()
    )
    rows = result.data or []
    if rows:
        return rows[0]

    raise HTTPException(status_code=404, detail="No linked Twitter account found")


def _normalize_tweets(tweets: list[dict], profile: dict) -> list[dict]:
    normalized = []
    for tweet in tweets:
        metrics = tweet.get("public_metrics", {}) or {}
        normalized.append({
            "id": tweet.get("id", ""),
            "username": tweet.get("username") or profile.get("platform_username", ""),
            "text": tweet.get("text", ""),
            "likes": metrics.get("like_count", tweet.get("likes", 0)),
            "retweets": metrics.get("retweet_count", tweet.get("retweets", 0)),
            "replies": metrics.get("reply_count", tweet.get("replies", 0)),
            "comments": [],
            "created_at": tweet.get("created_at"),
        })
    return normalized


_MOCK_ANALYSIS_TWEETS = [
    {"id": "t1", "username": "aurora_brand", "text": "Just launched Aurora Glow Serum 🌟 3K units in the first hour — the community showed up!", "likes": 847, "retweets": 234, "replies": 89, "comments": [], "created_at": "2026-05-12T09:23:00Z"},
    {"id": "t2", "username": "aurora_brand", "text": "Thread: How AI transformed our indie brand marketing in 2026 👇\nWe ran 3 ad variants via AdPulse across Instagram & X — here's what we learned.", "likes": 1243, "retweets": 567, "replies": 312, "comments": [], "created_at": "2026-05-10T14:15:00Z"},
    {"id": "t3", "username": "aurora_brand", "text": "Aurora Sleep Tea restock is LIVE 🍵✨ — use code SLEEPMORE for 15% off. Limited to 500 units!", "likes": 423, "retweets": 98, "replies": 45, "comments": [], "created_at": "2026-05-08T20:30:00Z"},
    {"id": "t4", "username": "aurora_brand", "text": "Behind the scenes: AI-generated campaign for Aurora Linen Set outperformed manual ads by 40% CTR 📈", "likes": 634, "retweets": 187, "replies": 76, "comments": [], "created_at": "2026-05-05T11:00:00Z"},
    {"id": "t5", "username": "aurora_brand", "text": "Customer love 💙 'I've been using Aurora products for 3 months and my skin has never looked better' — @skincarebyaanya", "likes": 289, "retweets": 67, "replies": 28, "comments": [], "created_at": "2026-05-02T16:45:00Z"},
    {"id": "t6", "username": "aurora_brand", "text": "New drop: Aurora Diffuser with 8 signature scents 🌿 Pre-order open now — ships in 5 days.", "likes": 512, "retweets": 143, "replies": 62, "comments": [], "created_at": "2026-04-29T08:00:00Z"},
    {"id": "t7", "username": "aurora_brand", "text": "Rebranding done right. We overhauled Aurora's entire tone of voice using AI — here's the before/after.", "likes": 389, "retweets": 201, "replies": 94, "comments": [], "created_at": "2026-04-26T12:30:00Z"},
    {"id": "t8", "username": "aurora_brand", "text": "Grateful for 10K followers 🙏 Started this brand in a bedroom with ₹50K. Now shipping to 14 cities. Aurora forever.", "likes": 1876, "retweets": 812, "replies": 445, "comments": [], "created_at": "2026-04-22T19:00:00Z"},
]


# ── Status endpoint (no auth — safe to call on page load) ─────────────────────

@router.get("/status")
async def twitter_status():
    """Return Twitter API capability flags without consuming any rate limit."""
    connector = TwitterConnector()
    return await connector.check_credentials()


# ── Analyze ───────────────────────────────────────────────────────────────────

@router.post("/analyze", response_model=AnalysisResponse)
async def analyze_tweets(request: AnalyzeRequest, _current_user_id: str = Depends(get_current_user)):
    """Analyze the authenticated user's own Twitter/X account."""
    if settings.use_mock_data:
        return {
            "profile": {
                "platform_user_id": "mock_001",
                "platform_username": "aurora_brand",
                "name": "Aurora Brand",
                "description": "Premium skincare, teas & home decor. Shipping to 14 cities 🌿",
                "public_metrics": {"followers_count": 10247, "following_count": 892, "tweet_count": 1847},
            },
            "audience": {"followers_count": 10247, "following": 892, "tweet_count": 1847, "listed_count": 63},
            "tweets": _MOCK_ANALYSIS_TWEETS[:request.max_tweets],
            "analysis": {
                "sentiment_overview": "Predominantly positive and enthusiastic. Product launches drive high engagement spikes with 3–4× above-average likes.",
                "engagement_insights": "Product announcement tweets outperform baseline by 340%. Emoji-led tweets with a single strong CTA get 2.1× more engagement.",
                "audience_sentiment": "Core audience is wellness-conscious millennials aged 24–35 in metro cities. High affinity for brand stories and sustainability.",
                "best_posting_strategy": "Post between 8–10 AM and 7–9 PM IST. Keep under 200 chars. One CTA per tweet. Reply to top comments within 30 min.",
                "key_themes": ["product launches", "skincare", "wellness", "brand story", "customer love", "AI marketing"],
                "recommendations": [
                    "Post 2–3× daily — consistency boosts algorithmic reach without audience fatigue",
                    "Reply to top comments within 30 minutes to amplify distribution",
                    "Pin your highest-engagement tweet as a profile hero",
                    "Add trending skincare hashtags (#GlowUp #SkincareTips) on weekends",
                    "Thread format for behind-the-scenes content gets 4× saves vs single tweets",
                ],
            },
        }

    connector = TwitterConnector()
    analyzer = TweetAIAnalyzer()
    caps = await connector.check_credentials()

    if not caps["can_read"] and not caps["can_post"]:
        raise HTTPException(
            status_code=400,
            detail={
                "error": "no_credentials",
                "message": "No Twitter API credentials configured.",
                "fix": [
                    "Add TWITTER_BEARER_TOKEN to backend/.env for read access",
                    "Add TWITTER_API_KEY, TWITTER_API_SECRET, TWITTER_ACCESS_TOKEN, TWITTER_ACCESS_TOKEN_SECRET for posting",
                    "Find these in Twitter Developer Portal → Your App → Keys and Tokens",
                ],
            },
        )

    # ── Resolve profile ───────────────────────────────────────────────────────
    if caps["can_post"]:
        # OAuth 1.0a static credentials — best source, always available
        try:
            profile = await connector.get_my_profile_v1()
        except Exception as exc:
            raise HTTPException(400, detail={"error": "v1_profile_fail", "message": str(exc), "fix": ["Check TWITTER_API_KEY / TWITTER_ACCESS_TOKEN in .env"]})
    else:
        # Fall back to OAuth 2.0 PKCE account stored in Supabase
        try:
            account = _linked_twitter_account(_current_user_id)
            profile = await connector.get_current_profile(account)
        except HTTPException:
            raise HTTPException(
                status_code=404,
                detail={"error": "no_account", "message": "No Twitter account linked and no OAuth 1.0a keys set.", "fix": ["Add TWITTER_API_KEY / TWITTER_ACCESS_TOKEN to .env OR connect via Settings"]},
            )

    user_id = profile.get("platform_user_id", "")
    if not user_id:
        raise HTTPException(400, "Could not determine Twitter user ID")

    # ── Fetch tweets — Playwright first (free tier can't read timelines via API) ─
    max_results = max(5, min(request.max_tweets, 100))
    _fallback_reason: str | None = None
    tweets: list[dict] = []

    username_to_scrape = profile.get("platform_username", "")

    # 1. Playwright scraper — works on free tier, uses saved browser session
    if username_to_scrape:
        try:
            from app.services.twitter_scraper import TwitterAnalyzer as ScraperAnalyzer
            scraper = ScraperAnalyzer()
            scraped = await scraper.scrape_tweets(
                query=username_to_scrape, mode="user", max_tweets=max_results
            )
            if scraped:
                tweets = scraped
                logger.info("Playwright scraper returned %d tweets for @%s", len(tweets), username_to_scrape)
            else:
                logger.warning("Playwright scraper returned 0 tweets for @%s — session may be logged out", username_to_scrape)
                _fallback_reason = "Playwright scraper returned no tweets — Twitter session may have expired. Re-run setup_twitter_session.py."
        except Exception as exc:
            logger.warning("Playwright scraper failed: %s", exc)
            _fallback_reason = f"Playwright unavailable ({exc})"

    # 2. Bearer Token / OAuth 2.0 fallback (likely 403 on free tier but worth trying)
    if not tweets:
        try:
            if caps["can_read"]:
                tweets = await connector.get_tweets_v1(user_id, max_results)
            else:
                account = _linked_twitter_account(_current_user_id)
                tweets = await connector.get_recent_tweets(account, max_tweets=max_results, profile=profile)
        except Exception as exc:
            err = str(exc)
            if "429" in err or "rate limit" in err.lower():
                _fallback_reason = "Rate limit hit — showing sample data."
            elif "402" in err or "Payment Required" in err or "403" in err or "Forbidden" in err:
                _fallback_reason = "Twitter free tier can't read timelines via API. Showing sample data — Playwright session is the recommended path."
            else:
                _fallback_reason = f"Tweet fetch failed: {exc}"

    # Fall back to sample data if real fetch failed or account has no tweets
    if not tweets:
        tweets_data = _MOCK_ANALYSIS_TWEETS[:max_results]
        normalized = tweets_data
        if not _fallback_reason:
            _fallback_reason = "No tweets found — showing sample data. Set USE_MOCK_DATA=false and ensure OAuth 1.0a keys are set."
    else:
        normalized = _normalize_tweets(tweets, profile)

    # ── Comment sentiment analysis (one Groq call per tweet with comments) ──────
    async def _enrich_comment_sentiment(tweet: dict) -> dict:
        comments = tweet.get("comments", [])
        if not comments:
            return tweet
        try:
            sentiment = await analyzer.analyze_comments(comments)
            return {**tweet, "comment_sentiment": sentiment}
        except Exception:
            return tweet

    normalized = list(
        await asyncio.gather(*[_enrich_comment_sentiment(t) for t in normalized])
    )

    analysis = await analyzer.analyze_tweets(normalized)

    metrics = profile.get("public_metrics", {}) or {}
    audience = {
        "followers_count": metrics.get("followers_count", 0),
        "following": metrics.get("following_count", 0),
        "tweet_count": metrics.get("tweet_count", 0),
        "listed_count": metrics.get("listed_count", 0),
    }

    # ── Persist to Supabase + MinIO (async, fire-and-forget) ─────────────────
    if not _fallback_reason:
        try:
            from app.services.twitter_storage import save_analysis
            await asyncio.to_thread(
                save_analysis,
                profile_username=profile.get("platform_username", ""),
                tweets=normalized,
                analysis=analysis,
            )
        except Exception:
            pass

    # Update Supabase social_accounts last_sync_at
    if supabase is not None and not _fallback_reason:
        try:
            resolved = resolve_internal_user_id(_current_user_id)
            supabase.table("social_accounts").update({
                "last_sync_at": datetime.now(timezone.utc).isoformat(),
            }).eq("user_id", resolved).eq("platform", "twitter").execute()
        except Exception:
            pass

    return {
        "profile": profile,
        "audience": audience,
        "tweets": normalized,
        "analysis": analysis,
        "fallback_reason": _fallback_reason,
    }


# ── Caption generator ─────────────────────────────────────────────────────────

@router.post("/caption", response_model=CaptionResponse)
async def generate_caption(request: CaptionRequest, _current_user_id: str = Depends(get_current_user)):
    """Generate a post-ready Twitter caption from analytics results."""
    analyzer = TweetAIAnalyzer()
    generated = await analyzer.generate_tweet_caption(
        query=request.topic or "Connected Twitter account",
        analysis=request.analysis,
        tweets=request.tweets,
        tone=request.tone,
    )
    return generated


# ── Publish ───────────────────────────────────────────────────────────────────

@router.post("/publish")
async def publish_to_twitter(request: PublishRequest, _current_user_id: str = Depends(get_current_user)):
    """Publish a text-only tweet.

    Try order:
      1. OAuth 2.0 PKCE linked account (user authenticated via Settings) — free tier compatible
      2. OAuth 1.0a static env credentials — free tier compatible if app has Read+Write
    Images are not posted (media upload requires paid Twitter API credits).
    """
    if settings.use_mock_data:
        return {
            "success": True,
            "tweet_id": "mock_tweet_123",
            "tweet_url": "https://x.com/aurora_brand/status/mock_tweet_123",
            "message": "Mock tweet published — connect a real account to post live",
            "mock": True,
        }

    connector = TwitterConnector()

    def _store_published(tweet_id: str, tweet_url: str, username: str):
        """Fire-and-forget: save to Redis so the Feed tab shows it."""
        import asyncio
        async def _save():
            try:
                raw = await redis_client.get("twitter:published:tweets")
                lst = json.loads(raw) if raw else []
                lst.insert(0, {
                    "tweet_id": tweet_id,
                    "tweet_url": tweet_url,
                    "posted_at": datetime.now(timezone.utc).isoformat(),
                    "username": username,
                })
                await redis_client.set("twitter:published:tweets", json.dumps(lst[:20]))
            except Exception:
                pass
        asyncio.create_task(_save())

    def _raise_from_error(exc: Exception):
        err = str(exc)
        if "402" in err or "Payment Required" in err or "credits" in err.lower():
            raise HTTPException(
                status_code=402,
                detail={
                    "error": "billing_required",
                    "message": "Twitter requires a payment method on your developer account to use the API, even on the free tier.",
                    "fix": [
                        "1. Go to developer.twitter.com → your app → Overview",
                        "2. Set up a payment method (free tier still has no monthly charge)",
                        "3. Ensure App Permissions are set to 'Read and Write'",
                        "4. Regenerate Access Token & Secret after changing permissions",
                        "5. Update TWITTER_ACCESS_TOKEN / TWITTER_ACCESS_TOKEN_SECRET in backend/.env",
                        "6. Restart the backend and try again",
                    ],
                },
            )
        if "403" in err or "forbidden" in err.lower() or "not configured with the appropriate oauth1 app permissions" in err.lower():
            raise HTTPException(
                status_code=403,
                detail={
                    "error": "permissions_not_set",
                    "message": "App has Read-only permissions — Write access is required to post.",
                    "fix": [
                        "1. developer.twitter.com → Projects & Apps → your app → User auth settings",
                        "2. Change App permissions: Read → Read and Write → Save",
                        "3. Keys & Tokens tab → Access Token and Secret → Regenerate",
                        "4. Update TWITTER_ACCESS_TOKEN and TWITTER_ACCESS_TOKEN_SECRET in backend/.env",
                        "5. Restart the backend",
                    ],
                },
            )
        if "401" in err or "unauthorized" in err.lower():
            raise HTTPException(
                status_code=401,
                detail={
                    "error": "oauth_invalid",
                    "message": "OAuth credentials are invalid or expired.",
                    "fix": [
                        "Regenerate Access Token & Secret in Twitter Dev Portal",
                        "Update TWITTER_ACCESS_TOKEN + TWITTER_ACCESS_TOKEN_SECRET in .env",
                        "Restart the backend",
                    ],
                },
            )
        raise HTTPException(status_code=502, detail={"error": "api_error", "message": f"Twitter API error: {exc}", "fix": []})

    # ── Path A: Playwright browser session (FREE — no API credits needed) ───────
    pw_error: str | None = None
    try:
        pw_result = await connector.publish_with_playwright(request.content)
        if pw_result.get("ok"):
            tweet_id = pw_result.get("tweet_id") or "unknown"
            tweet_url_out = pw_result.get("tweet_url") or "https://x.com"
            username = "twitter"
            try:
                profile = await connector.get_my_profile_v1()
                username = profile.get("platform_username", "twitter")
                if tweet_id and tweet_id != "unknown":
                    tweet_url_out = f"https://x.com/{username}/status/{tweet_id}"
            except Exception:
                pass
            _store_published(tweet_id, tweet_url_out, username)
            return {"success": True, "tweet_id": tweet_id, "tweet_url": tweet_url_out, "platform_username": username}
        pw_error = pw_result.get("error", "Playwright posting failed")
        logger.warning("Playwright post failed: %s", pw_error)
    except Exception as exc:
        pw_error = str(exc)
        logger.warning("Playwright publish raised: %s", pw_error)

    # ── Path B: OAuth 2.0 PKCE linked account ────────────────────────────────
    try:
        account = _linked_twitter_account(_current_user_id)
        try:
            tweet_id = await connector.publish_post(account=account, content=request.content)
            username = account.get("platform_username", "twitter")
            tweet_url_out = f"https://x.com/{username}/status/{tweet_id}"
            _store_published(tweet_id, tweet_url_out, username)
            return {"success": True, "tweet_id": tweet_id, "tweet_url": tweet_url_out, "platform_username": username}
        except Exception as exc:
            logger.warning("PKCE publish failed (%s), trying OAuth 1.0a…", exc)
    except HTTPException:
        pass  # no linked account

    # ── Path C: OAuth 1.0a static credentials ────────────────────────────────
    caps = await connector.check_credentials()
    if caps["can_post"]:
        try:
            tweet_id = await connector.publish_with_oauth1a(request.content)
            try:
                profile = await connector.get_my_profile_v1()
                username = profile.get("platform_username", "twitter")
            except Exception:
                username = "twitter"
            tweet_url_out = f"https://x.com/{username}/status/{tweet_id}"
            _store_published(tweet_id, tweet_url_out, username)
            return {"success": True, "tweet_id": tweet_id, "tweet_url": tweet_url_out, "platform_username": username}
        except HTTPException:
            raise
        except Exception:
            pass  # fall through to Playwright error below

    # All paths failed — surface the Playwright error (root cause)
    raise HTTPException(
        status_code=503,
        detail={
            "error": "playwright_session_issue",
            "message": pw_error or "Playwright session unavailable — cannot post without API billing.",
            "fix": [
                "The free posting path uses your saved browser session.",
                "Run: python backend/scripts/setup_twitter_session.py",
                "Log in to Twitter in the browser window that opens.",
                "Close the window — the session is saved automatically.",
                "Then try posting again.",
            ],
        },
    )


# ── Profile ───────────────────────────────────────────────────────────────────

@router.get("/profile")
async def get_profile(_current_user_id: str = Depends(get_current_user)):
    """Return the connected Twitter profile for the authenticated user."""
    connector = TwitterConnector()
    caps = await connector.check_credentials()
    if caps["can_post"]:
        return await connector.get_my_profile_v1()
    account = _linked_twitter_account(_current_user_id)
    return await connector.get_current_profile(account)


# ── Pipeline (background-safe fetch + analyze + cache) ────────────────────────

@router.post("/pipeline")
async def run_twitter_pipeline(
    _current_user_id: str = Depends(get_current_user),
    max_results: int = Query(default=10, ge=5, le=100),
    force_refresh: bool = Query(default=False),
):
    """Force-refresh tweet cache, run AI analysis, return summary.
    Suitable for scheduled pipeline / cron triggers.
    - force_refresh=true: clears the 15-min Redis cache before fetching
    """
    if settings.use_mock_data:
        analyzer = TweetAIAnalyzer()
        analysis = await analyzer.analyze_tweets(_MOCK_ANALYSIS_TWEETS[:max_results])
        return {
            "success": True,
            "tweets_fetched": len(_MOCK_ANALYSIS_TWEETS[:max_results]),
            "profile_username": "aurora_brand",
            "fallback": "Mock mode — real data disabled",
            "top_recommendations": (analysis.get("recommendations") or [])[:3],
            "ran_at": datetime.now(timezone.utc).isoformat(),
            "mock": True,
        }

    connector = TwitterConnector()
    analyzer = TweetAIAnalyzer()
    caps = await connector.check_credentials()

    if not caps["can_post"] and not caps["can_read"]:
        raise HTTPException(
            status_code=400,
            detail={
                "error": "no_credentials",
                "message": "No Twitter credentials configured. Add TWITTER_BEARER_TOKEN and/or OAuth 1.0a keys to .env.",
            },
        )

    # Resolve profile
    if caps["can_post"]:
        try:
            profile = await connector.get_my_profile_v1()
        except Exception as exc:
            raise HTTPException(400, detail={"error": "profile_fail", "message": str(exc)})
    else:
        account = _linked_twitter_account(_current_user_id)
        profile = await connector.get_current_profile(account)

    user_id = profile.get("platform_user_id", "")
    if not user_id:
        raise HTTPException(400, "Could not determine Twitter user ID")

    max_results = max(5, min(max_results, 100))

    # Optionally clear the tweet cache to force a fresh fetch
    if force_refresh:
        cache_key = f"twitter:v1:tweets:{user_id}:{max_results}"
        await redis_client.delete(cache_key)

    tweets: list[dict] = []
    fallback: str | None = None

    try:
        if caps["can_read"]:
            tweets = await connector.get_tweets_v1(user_id, max_results)
        else:
            account = _linked_twitter_account(_current_user_id)
            tweets = await connector.get_recent_tweets(account, max_tweets=max_results, profile=profile)
    except Exception as exc:
        err = str(exc)
        if "402" in err or "Payment Required" in err:
            fallback = "Timeline reads require Twitter Basic ($100/mo). Post functionality is unaffected."
        elif "429" in err or "rate limit" in err.lower():
            fallback = "Rate limit hit — results from last cache window used."
        else:
            fallback = f"Tweet fetch failed: {exc}"

    normalized = _normalize_tweets(tweets, profile) if tweets else _MOCK_ANALYSIS_TWEETS[:max_results]
    analysis = await analyzer.analyze_tweets(normalized)

    # Persist last-run timestamp
    if supabase is not None:
        try:
            resolved = resolve_internal_user_id(_current_user_id)
            supabase.table("social_accounts").update({
                "last_sync_at": datetime.now(timezone.utc).isoformat(),
            }).eq("user_id", resolved).eq("platform", "twitter").execute()
        except Exception:
            pass

    return {
        "success": True,
        "tweets_fetched": len(tweets),
        "tweets_analyzed": len(normalized),
        "profile_username": profile.get("platform_username", ""),
        "fallback": fallback,
        "top_recommendations": (analysis.get("recommendations") or [])[:3],
        "sentiment": analysis.get("sentiment_overview", ""),
        "ran_at": datetime.now(timezone.utc).isoformat(),
    }


# ── Validate OAuth 1.0a (live API call) ──────────────────────────────────────

@router.get("/validate")
async def validate_twitter_credentials():
    """Actually call Twitter API via tweepy to verify OAuth 1.0a keys work."""
    connector = TwitterConnector()
    caps = await connector.check_credentials()
    if not caps["can_post"]:
        return {
            "valid": False,
            "can_post": False,
            "can_read": caps["can_read"],
            "error": "Missing OAuth 1.0a keys in backend/.env (TWITTER_API_KEY, TWITTER_API_SECRET, TWITTER_ACCESS_TOKEN, TWITTER_ACCESS_TOKEN_SECRET)",
        }
    try:
        profile = await connector.get_my_profile_v1()
        return {
            "valid": True,
            "can_post": True,
            "can_read": caps["can_read"],
            "username": profile.get("platform_username"),
            "name": profile.get("name"),
            "followers": profile.get("public_metrics", {}).get("followers_count", 0),
        }
    except Exception as exc:
        return {
            "valid": False,
            "can_post": False,
            "can_read": caps["can_read"],
            "error": str(exc),
        }


# ── oEmbed proxy (Twitter embeds — free, no auth) ────────────────────────────

@router.get("/oembed")
async def get_tweet_oembed(tweet_url: str = Query(..., description="Full URL of the tweet to embed")):
    """Proxy Twitter's oEmbed API — returns embeddable HTML. No rate limit on free tier."""
    import httpx
    try:
        async with httpx.AsyncClient(timeout=10) as client:
            resp = await client.get(
                "https://publish.twitter.com/oembed",
                params={"url": tweet_url, "theme": "dark", "dnt": "true", "omit_script": "true"},
            )
            resp.raise_for_status()
            return resp.json()
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"oEmbed fetch failed: {exc}")


# ── Published tweets list (from AdPulse Redis store) ─────────────────────────

@router.get("/published")
async def get_published_tweets():
    """Return tweet IDs/URLs published through AdPulse (stored in Redis after each post)."""
    raw = await redis_client.get("twitter:published:tweets")
    if not raw:
        return {"tweets": []}
    return {"tweets": json.loads(raw)}

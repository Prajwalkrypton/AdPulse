from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from typing import List
from datetime import datetime, timezone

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

    # ── Fetch tweets (cached 15 min to stay within rate limits) ──────────────
    max_results = max(5, min(request.max_tweets, 100))
    _fallback_reason: str | None = None

    try:
        if caps["can_read"]:
            tweets = await connector.get_tweets_v1(user_id, max_results)
        else:
            account = _linked_twitter_account(_current_user_id)
            tweets = await connector.get_recent_tweets(account, max_tweets=max_results, profile=profile)
    except Exception as exc:
        err = str(exc)
        if "429" in err or "rate limit" in err.lower():
            _fallback_reason = "Rate limit hit — showing cached sample data. Results refresh every 15 min."
            tweets = []
        elif "402" in err or "Payment Required" in err or "credits" in err.lower():
            _fallback_reason = "Twitter Basic tier required for timeline reads ($100/mo). Showing sample data. Posting still works."
            tweets = []
        else:
            _fallback_reason = f"Could not fetch tweets ({exc}). Showing sample data."
            tweets = []

    # Fall back to sample data if real fetch failed or account has no tweets
    if not tweets:
        tweets_data = _MOCK_ANALYSIS_TWEETS[:max_results]
        normalized = tweets_data
        if not _fallback_reason:
            _fallback_reason = "No tweets found on this account — showing sample data."
    else:
        normalized = _normalize_tweets(tweets, profile)

    analysis = await analyzer.analyze_tweets(normalized)

    metrics = profile.get("public_metrics", {}) or {}
    audience = {
        "followers_count": metrics.get("followers_count", 0),
        "following": metrics.get("following_count", 0),
        "tweet_count": metrics.get("tweet_count", 0),
        "listed_count": metrics.get("listed_count", 0),
    }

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
        "fallback_reason": _fallback_reason,  # non-null → frontend shows sample-data notice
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
    """Publish a tweet — prefers OAuth 1.0a static credentials, falls back to linked account."""

    if settings.use_mock_data:
        return {
            "success": True,
            "tweet_id": "mock_tweet_123",
            "tweet_url": "https://x.com/aurora_brand/status/mock_tweet_123",
            "message": "Mock tweet published — connect a real account to post live",
            "mock": True,
        }

    connector = TwitterConnector()
    caps = await connector.check_credentials()

    # ── Path A: OAuth 1.0a static credentials ────────────────────────────────
    if caps["can_post"]:
        try:
            tweet_id = await connector.publish_with_oauth1a(request.content)
            try:
                profile = await connector.get_my_profile_v1()
                username = profile.get("platform_username", "twitter")
            except Exception:
                username = "twitter"
            return {
                "success": True,
                "tweet_id": tweet_id,
                "tweet_url": f"https://x.com/{username}/status/{tweet_id}",
                "platform_username": username,
            }
        except Exception as exc:
            err = str(exc)
            logger.error("Twitter publish failed", error=err)
            if "403" in err or "not configured with the appropriate oauth1 app permissions" in err.lower() or "forbidden" in err.lower():
                raise HTTPException(
                    status_code=403,
                    detail={
                        "error": "permissions_not_set",
                        "message": "App has Read-only permissions. You need to enable Write access in the Twitter Developer Portal.",
                        "fix": [
                            "1. Go to developer.twitter.com → Projects & Apps → your app",
                            "2. Click 'Edit' under User authentication settings",
                            "3. Change App permissions from 'Read' to 'Read and Write'",
                            "4. Save, then go to Keys & Tokens tab",
                            "5. Under 'Access Token and Secret' → click Regenerate",
                            "6. Copy the NEW Access Token and Access Token Secret into backend/.env",
                            "7. Update: TWITTER_ACCESS_TOKEN=<new> and TWITTER_ACCESS_TOKEN_SECRET=<new>",
                            "8. Restart the backend — posting will then work on the free tier",
                        ],
                    },
                )
            if "401" in err or "unauthorized" in err.lower():
                raise HTTPException(
                    status_code=401,
                    detail={
                        "error": "oauth_invalid",
                        "message": "OAuth 1.0a credentials are invalid or expired. Regenerate your Access Token.",
                        "fix": [
                            "Twitter Dev Portal → Keys & Tokens → Regenerate Access Token & Secret",
                            "Update TWITTER_ACCESS_TOKEN and TWITTER_ACCESS_TOKEN_SECRET in .env",
                            "Restart the backend",
                        ],
                    },
                )
            raise HTTPException(status_code=502, detail={"error": "api_error", "message": f"Twitter API error: {exc}", "fix": []})

    # ── Path B: OAuth 2.0 PKCE account (Supabase linked) ────────────────────
    try:
        account = _linked_twitter_account(_current_user_id)
    except HTTPException:
        raise HTTPException(
            status_code=403,
            detail={
                "error": "no_account",
                "message": "No Twitter posting credentials available.",
                "fix": [
                    "Recommended: add OAuth 1.0a keys to backend/.env:",
                    "  TWITTER_API_KEY=<Consumer Key>",
                    "  TWITTER_API_SECRET=<Consumer Secret>",
                    "  TWITTER_ACCESS_TOKEN=<Access Token>",
                    "  TWITTER_ACCESS_TOKEN_SECRET=<Access Token Secret>",
                    "Alternative: connect Twitter via Settings → Social Accounts (requires ngrok for local dev)",
                ],
            },
        )

    try:
        tweet_id = await connector.publish_post(account=account, content=request.content)
    except Exception as exc:
        err = str(exc)
        if "401" in err or "403" in err:
            raise HTTPException(
                status_code=401,
                detail={
                    "error": "oauth_invalid",
                    "message": "Twitter token is invalid or expired.",
                    "fix": [
                        "Go to Settings → Social Accounts → Disconnect Twitter, then reconnect",
                        "Or add static OAuth 1.0a keys to .env instead (no reconnect needed)",
                    ],
                },
            )
        raise HTTPException(status_code=502, detail={"error": "api_error", "message": f"Twitter API error: {exc}", "fix": []})

    return {
        "success": True,
        "tweet_id": tweet_id,
        "tweet_url": f"https://x.com/{account.get('platform_username', 'twitter')}/status/{tweet_id}",
        "platform_username": account.get("platform_username", ""),
    }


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

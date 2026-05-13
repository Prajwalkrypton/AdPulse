from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from typing import List
from datetime import datetime, timezone

from app.config import settings
from app.db.supabase_client import supabase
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
            "username": profile.get("platform_username", ""),
            "text": tweet.get("text", ""),
            "likes": metrics.get("like_count", tweet.get("likes", 0)),
            "retweets": metrics.get("retweet_count", tweet.get("retweets", 0)),
            "replies": metrics.get("reply_count", tweet.get("replies", 0)),
            "comments": [],
            "created_at": tweet.get("created_at"),
        })
    return normalized


@router.post("/analyze", response_model=AnalysisResponse)
async def analyze_tweets(request: AnalyzeRequest, _current_user_id: str = Depends(get_current_user)):
    """Analyze the authenticated user's own Twitter/X account."""
    
    connector = TwitterConnector()
    analyzer = TweetAIAnalyzer()

    account = _linked_twitter_account(_current_user_id)

    profile = await connector.get_current_profile(account)
    tweets = await connector.get_recent_tweets(account, max_tweets=request.max_tweets, profile=profile)
    audience = await connector.fetch_audience(account, profile=profile)
    
    if not tweets:
        raise HTTPException(400, "No tweets found for linked account")

    normalized_tweets = _normalize_tweets(tweets, profile)

    analysis = await analyzer.analyze_tweets(normalized_tweets)

    if supabase is not None and account.get("id"):
        supabase.table("social_accounts").update({
            "last_sync_at": datetime.now(timezone.utc).isoformat(),
        }).eq("id", str(account["id"])).execute()
    
    return {
        "profile": profile,
        "audience": audience,
        "tweets": normalized_tweets,
        "analysis": analysis,
    }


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


@router.post("/publish")
async def publish_to_twitter(request: PublishRequest, _current_user_id: str = Depends(get_current_user)):
    """Publish a tweet using the user's linked Twitter account."""

    if settings.use_mock_data:
        return {
            "success": True,
            "tweet_id": "mock_tweet_123",
            "tweet_url": "https://x.com/mock/status/mock_tweet_123",
            "message": "Mock tweet published",
        }

    account = _linked_twitter_account(_current_user_id)
    connector = TwitterConnector()
    tweet_id = await connector.publish_post(account=account, content=request.content)

    return {
        "success": True,
        "tweet_id": tweet_id,
        "tweet_url": f"https://x.com/{account.get('platform_username', 'twitter')}/status/{tweet_id}",
        "platform_username": account.get("platform_username", ""),
    }

@router.get("/profile")
async def get_profile(_current_user_id: str = Depends(get_current_user)):
    """Return connected Twitter profile for the authenticated user."""
    account = _linked_twitter_account(_current_user_id)
    connector = TwitterConnector()
    profile = await connector.get_current_profile(account)
    return profile
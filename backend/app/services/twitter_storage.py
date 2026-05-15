"""
Twitter analytics persistence — Supabase + MinIO.

Call save_analysis() after every scrape+analyze run.
Gracefully skips whichever backend isn't configured.
"""
from __future__ import annotations

import json
import logging
from datetime import datetime, timezone
from typing import Optional

logger = logging.getLogger(__name__)


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def save_analysis(
    *,
    profile_username: str,
    tweets: list[dict],
    analysis: dict,
    ran_at: Optional[str] = None,
) -> Optional[str]:
    """
    Persist a full analytics snapshot.
    Returns the Supabase analysis UUID on success, else None.

    tweets: each dict may contain 'comments' (list) and 'comment_sentiment' (dict).
    """
    now = ran_at or _now_iso()

    total_likes    = sum(t.get("likes",    0) for t in tweets)
    total_retweets = sum(t.get("retweets", 0) for t in tweets)
    total_replies  = sum(t.get("replies",  0) for t in tweets)
    avg_engagement = round(
        (total_likes + total_retweets) / len(tweets), 2
    ) if tweets else 0.0

    # ── MinIO — raw full snapshot JSON ───────────────────────────────────────
    minio_path: Optional[str] = None
    try:
        from app.services.minio_service import upload_file
        raw = json.dumps(
            {"profile_username": profile_username, "ran_at": now, "tweets": tweets, "analysis": analysis},
            ensure_ascii=False,
            default=str,
        ).encode("utf-8")
        safe_ts = now.replace(":", "-").replace("+", "")
        minio_path = upload_file(
            data=raw,
            object_path=f"twitter/analyses/{profile_username}/{safe_ts}.json",
            content_type="application/json",
        )
    except Exception as exc:
        logger.warning("MinIO twitter save failed: %s", exc)

    # ── Supabase ─────────────────────────────────────────────────────────────
    analysis_id: Optional[str] = None
    try:
        from app.db.supabase_client import supabase
        if supabase is None:
            return None

        # 1. Insert analysis record
        res = supabase.table("twitter_analyses").insert({
            "profile_username":      profile_username,
            "ran_at":                now,
            "tweet_count":           len(tweets),
            "total_likes":           total_likes,
            "total_retweets":        total_retweets,
            "total_replies":         total_replies,
            "avg_engagement":        avg_engagement,
            "sentiment_overview":    analysis.get("sentiment_overview",    ""),
            "engagement_insights":   analysis.get("engagement_insights",   ""),
            "audience_sentiment":    analysis.get("audience_sentiment",    ""),
            "best_posting_strategy": analysis.get("best_posting_strategy", ""),
            "key_themes":            analysis.get("key_themes",       []),
            "recommendations":       analysis.get("recommendations",  []),
            "trending_topics":       analysis.get("trending_topics",  []),
            "minio_path":            minio_path,
            "raw_analysis_json":     analysis,
        }).execute()
        rows = res.data or []
        if rows:
            analysis_id = rows[0].get("id")

        # 2. Upsert tweets + insert comments
        for tweet in tweets:
            tweet_id = str(tweet.get("id", "")).strip()
            if not tweet_id or tweet_id.startswith("t"):
                # skip mock IDs (t1, t2 …)
                continue

            comments: list[dict] = tweet.get("comments", [])
            comment_sentiment: dict = tweet.get("comment_sentiment", {})

            supabase.table("twitter_tweets").upsert({
                "id":                     tweet_id,
                "analysis_id":            analysis_id,
                "username":               tweet.get("username", profile_username),
                "text":                   tweet.get("text", ""),
                "likes":                  tweet.get("likes", 0),
                "retweets":               tweet.get("retweets", 0),
                "replies":                tweet.get("replies", 0),
                "tweet_url":              tweet.get("url") or tweet.get("tweet_url"),
                "comment_count":          len(comments),
                "comment_sentiment":      comment_sentiment.get("overall_sentiment"),
                "comment_sentiment_json": comment_sentiment or None,
                "scraped_at":             now,
            }, on_conflict="id").execute()

            if comments:
                supabase.table("twitter_comments").insert([
                    {"tweet_id": tweet_id, "username": c.get("username", ""), "text": c.get("text", ""), "scraped_at": now}
                    for c in comments if c.get("text")
                ]).execute()

    except Exception as exc:
        logger.warning("Supabase twitter save failed: %s", exc)

    return analysis_id


def get_recent_analyses(profile_username: str, limit: int = 10) -> list[dict]:
    """Return the last N analysis snapshots for a username."""
    try:
        from app.db.supabase_client import supabase
        if supabase is None:
            return []
        res = (
            supabase.table("twitter_analyses")
            .select("id,ran_at,tweet_count,total_likes,total_retweets,avg_engagement,sentiment_overview")
            .eq("profile_username", profile_username)
            .order("ran_at", desc=True)
            .limit(limit)
            .execute()
        )
        return res.data or []
    except Exception:
        return []

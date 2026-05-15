"""
Temporary one-time endpoint to seed an OAuth 2.0 Twitter token into Supabase.
Remove this file after use.
"""
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from datetime import datetime, timezone, timedelta

from app.db.supabase_client import supabase
from app.utils.user_identity import resolve_internal_user_id
from app.utils.encryption import encrypt_token

router = APIRouter(prefix="/twitter-seed", tags=["Twitter Seed"])


class SeedRequest(BaseModel):
    clerk_user_id: str
    access_token: str
    refresh_token: str
    platform_user_id: str = "2054612619089367040"
    platform_username: str = "adpulse94782"


@router.post("/oauth2")
async def seed_twitter_oauth2(body: SeedRequest):
    """Manually insert OAuth 2.0 user tokens into social_accounts. One-time use."""
    if supabase is None:
        raise HTTPException(500, "Supabase not configured")

    internal_id = resolve_internal_user_id(body.clerk_user_id)

    row = {
        "user_id": internal_id,
        "store_id": "00000000-0000-0000-0000-000000000000",
        "platform": "twitter",
        "platform_user_id": body.platform_user_id,
        "platform_username": body.platform_username,
        "access_token_encrypted": encrypt_token(body.access_token),
        "refresh_token_encrypted": encrypt_token(body.refresh_token),
        "token_expires_at": (datetime.now(timezone.utc) + timedelta(hours=2)).isoformat(),
        "scopes": "tweet.read tweet.write users.read offline.access",
        "is_active": True,
        "last_sync_at": datetime.now(timezone.utc).isoformat(),
    }

    result = supabase.table("social_accounts").upsert(
        row, on_conflict="user_id,platform,platform_user_id"
    ).execute()

    return {
        "success": True,
        "rows_upserted": len(result.data or []),
        "internal_user_id": internal_id,
        "platform_username": body.platform_username,
        "note": "Access token expires in ~2 hours. Backend will auto-refresh using the refresh token.",
    }

"""
Social OAuth flows and account management.
OAuth tokens are encrypted with AES-256 before storage.
"""
from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel
from uuid import UUID
from app.db.supabase_client import supabase
from app.utils.encryption import encrypt_token, decrypt_token

router = APIRouter(prefix="/auth", tags=["Auth"])


class SocialLinkRequest(BaseModel):
    user_id: UUID
    store_id: UUID
    platform: str   # 'instagram' | 'facebook' | 'twitter'
    redirect_uri: str


@router.get("/social-accounts/{user_id}")
async def list_social_accounts(user_id: UUID):
    """List all linked social accounts for a user."""
    result = (
        supabase.table("social_accounts")
        .select("id, platform, platform_username, is_active, last_sync_at")
        .eq("user_id", str(user_id))
        .execute()
    )
    return {"accounts": result.data}


@router.delete("/social-accounts/{account_id}")
async def unlink_social_account(account_id: UUID):
    """Disconnect a linked social account."""
    supabase.table("social_accounts").delete().eq("id", str(account_id)).execute()
    return {"success": True, "message": "Account disconnected"}


@router.post("/social-accounts/{account_id}/refresh")
async def refresh_social_token(account_id: UUID):
    """Manually trigger a token refresh for a social account."""
    result = (
        supabase.table("social_accounts")
        .select("*")
        .eq("id", str(account_id))
        .single()
        .execute()
    )
    if not result.data:
        raise HTTPException(status_code=404, detail="Social account not found")
    # Token refresh logic delegated to platform-specific connectors (Phase 5)
    return {"success": True, "message": "Token refresh queued"}


# -------------------------------------------------------------------------
# Twitter/X OAuth 2.0 PKCE
# -------------------------------------------------------------------------

@router.get("/twitter/authorize")
async def twitter_authorize(store_id: UUID, user_id: str):
    """Return the Twitter OAuth 2.0 authorization URL (PKCE flow)."""
    from app.services.social.twitter import TwitterConnector
    connector = TwitterConnector()
    url, state, code_verifier = connector.get_auth_url(str(store_id), str(user_id))
    # In production: store state+code_verifier in Redis with TTL=10min
    return {"auth_url": url, "state": state}


@router.get("/twitter/callback")
async def twitter_callback(code: str, state: str):
    """Handle Twitter OAuth callback and store encrypted tokens."""
    from app.services.social.twitter import TwitterConnector
    connector = TwitterConnector()
    account_data = await connector.handle_callback(code, state)

    # Map Clerk ID to internal UUID if necessary
    if account_data["user_id"].startswith("user_"):
        user_res = (
            supabase.table("users")
            .select("id")
            .eq("clerk_id", account_data["user_id"])
            .single()
            .execute()
        )
        if user_res.data:
            account_data["user_id"] = user_res.data["id"]

    # Encrypt tokens before storage
    account_data["access_token_encrypted"] = encrypt_token(
        account_data.pop("access_token", "")
    )
    if account_data.get("refresh_token"):
        account_data["refresh_token_encrypted"] = encrypt_token(
            account_data.pop("refresh_token", "")
        )
    
    supabase.table("social_accounts").upsert(
        account_data, 
        on_conflict="user_id,platform,platform_user_id"
    ).execute()
    
    from fastapi.responses import RedirectResponse
    return RedirectResponse(url="http://localhost:5173/dashboard/settings?status=success&platform=twitter")


# -------------------------------------------------------------------------
# Facebook / Instagram OAuth
# -------------------------------------------------------------------------

@router.get("/facebook/authorize")
async def facebook_authorize(store_id: UUID, user_id: UUID):
    from app.services.social.facebook import FacebookConnector
    connector = FacebookConnector()
    url = connector.get_auth_url(str(store_id), str(user_id))
    return {"auth_url": url}


@router.get("/facebook/callback")
async def facebook_callback(code: str, state: str):
    from app.services.social.facebook import FacebookConnector
    connector = FacebookConnector()
    account_data = await connector.handle_callback(code, state)
    account_data["access_token_encrypted"] = encrypt_token(
        account_data.pop("access_token", "")
    )
    supabase.table("social_accounts").upsert(
        account_data, 
        on_conflict="user_id,platform,platform_user_id"
    ).execute()
    return {"success": True, "platform": "facebook"}

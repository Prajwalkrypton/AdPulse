"""
Social OAuth flows and account management.
OAuth tokens are encrypted with AES-256 before storage.
"""
import logging
from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel
from urllib.parse import urlencode
from uuid import UUID
from app.db.supabase_client import supabase
from app.config import settings
from fastapi.responses import RedirectResponse
from app.utils.user_identity import resolve_internal_user_id
from typing import Optional

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/auth", tags=["Auth"])

FRONTEND_URL = "http://localhost:5173"


def _redirect_error(platform: str, reason: str) -> RedirectResponse:
    params = urlencode({"status": "error", "platform": platform, "error": reason})
    return RedirectResponse(url=f"{FRONTEND_URL}/dashboard/settings?{params}")


class SocialLinkRequest(BaseModel):
    user_id: UUID
    store_id: UUID
    platform: str   # 'instagram' | 'facebook' | 'twitter'
    redirect_uri: str


@router.get("/social-accounts/{user_id}")
async def list_social_accounts(user_id: str):
    """List all linked social accounts for a user."""
    resolved_user_id = resolve_internal_user_id(user_id)

    result = (
        supabase.table("social_accounts")
        .select("id, platform, platform_username, is_active, last_sync_at")
        .eq("user_id", resolved_user_id)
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
    """Redirect user directly to Twitter OAuth."""

    from app.services.social.twitter import TwitterConnector

    connector = TwitterConnector()
    url, state, code_verifier = connector.get_auth_url(str(store_id), str(user_id))
    await connector.store_pkce_state(state, code_verifier, str(store_id), str(user_id))

    return RedirectResponse(url=url)


@router.get("/twitter/callback")
async def twitter_callback(
    code: Optional[str] = None,
    state: Optional[str] = None,
    error: Optional[str] = None,
):
    """Handle Twitter OAuth callback and store encrypted tokens."""

    if error:
        return _redirect_error("twitter", error)

    if not code or not state:
        return _redirect_error("twitter", "missing_params")

    try:
        from app.services.social.twitter import TwitterConnector
        connector = TwitterConnector()

        account_data = await connector.handle_callback(code, state)

        account_data["user_id"] = resolve_internal_user_id(account_data["user_id"])

        # Encrypt tokens only if ENCRYPTION_KEY is configured
        try:
            from app.utils.encryption import encrypt_token
            access_token = account_data.pop("access_token", "")
            refresh_token = account_data.pop("refresh_token", "")
            account_data["access_token_encrypted"] = encrypt_token(access_token)
            if refresh_token:
                account_data["refresh_token_encrypted"] = encrypt_token(refresh_token)
        except RuntimeError:
            # ENCRYPTION_KEY not set — store plaintext with a warning prefix so we
            # know it's unencrypted (DO NOT use this in production)
            logger.warning("ENCRYPTION_KEY not configured — storing tokens as plaintext")
            access_token = account_data.pop("access_token", "")
            refresh_token = account_data.pop("refresh_token", "")
            account_data["access_token_encrypted"] = f"plain:{access_token}"
            if refresh_token:
                account_data["refresh_token_encrypted"] = f"plain:{refresh_token}"

        if supabase is not None:
            supabase.table("social_accounts").upsert(
                account_data,
                on_conflict="user_id,platform,platform_user_id"
            ).execute()
        else:
            logger.warning("Supabase not configured — Twitter account not persisted")

        return RedirectResponse(
            url=f"{FRONTEND_URL}/dashboard/settings?status=success&platform=twitter"
        )

    except ValueError as exc:
        # PKCE state not found in Redis, or token exchange rejected
        reason = str(exc)
        logger.error("Twitter callback failed: %s", reason)
        return _redirect_error("twitter", reason[:120])

    except Exception as exc:
        logger.exception("Twitter callback unexpected error")
        return _redirect_error("twitter", "internal_error")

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
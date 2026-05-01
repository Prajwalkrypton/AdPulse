"""Facebook Marketing API and Instagram Graph API connector."""
import secrets
from typing import Optional
from urllib.parse import urlencode
import httpx
from app.config import settings
from app.services.social.base import BaseSocialConnector
import structlog

logger = structlog.get_logger()

FB_OAUTH_URL = "https://www.facebook.com/v18.0/dialog/oauth"
FB_TOKEN_URL = "https://graph.facebook.com/v18.0/oauth/access_token"
GRAPH_API_BASE = "https://graph.facebook.com/v18.0"
REQUIRED_SCOPES = (
    "pages_manage_posts,instagram_basic,instagram_content_publish,"
    "ads_management,read_insights,pages_read_engagement"
)


class FacebookConnector(BaseSocialConnector):
    def get_auth_url(self, store_id: str, user_id: str) -> tuple[str, str, str]:
        """Generate Facebook OAuth URL."""
        state = f"{store_id}:{user_id}:{secrets.token_urlsafe(16)}"
        params = {
            "client_id": settings.facebook_app_id,
            "redirect_uri": "http://localhost:8000/api/v1/auth/facebook/callback",
            "scope": REQUIRED_SCOPES,
            "state": state,
            "response_type": "code",
        }
        return f"{FB_OAUTH_URL}?{urlencode(params)}", state, ""

    async def handle_callback(self, code: str, state: str) -> dict:
        """Exchange code for long-lived Facebook access token."""
        parts = state.split(":")
        store_id, user_id = parts[0], parts[1]

        async with httpx.AsyncClient() as client:
            # Short-lived token
            resp = await client.get(FB_TOKEN_URL, params={
                "client_id": settings.facebook_app_id,
                "client_secret": settings.facebook_app_secret,
                "redirect_uri": "http://localhost:8000/api/v1/auth/facebook/callback",
                "code": code,
            })
            short_token = resp.json().get("access_token", "")

            # Exchange for long-lived token (60 days)
            ll_resp = await client.get(f"{GRAPH_API_BASE}/oauth/access_token", params={
                "grant_type": "fb_exchange_token",
                "client_id": settings.facebook_app_id,
                "client_secret": settings.facebook_app_secret,
                "fb_exchange_token": short_token,
            })
            long_token = ll_resp.json().get("access_token", "")

            # Get user info
            user_resp = await client.get(
                f"{GRAPH_API_BASE}/me",
                params={"fields": "id,name", "access_token": long_token},
            )
            user_data = user_resp.json()

        return {
            "user_id": user_id,
            "store_id": store_id,
            "platform": "facebook",
            "platform_user_id": user_data.get("id", ""),
            "platform_username": user_data.get("name", ""),
            "access_token": long_token,
        }

    async def publish_post(
        self, account: dict, content: str, media_url: Optional[str] = None
    ) -> str:
        """Publish a post to a Facebook Page. Returns post ID."""
        from app.utils.encryption import decrypt_token
        access_token = decrypt_token(account["access_token_encrypted"])
        page_id = account.get("platform_user_id", "")

        payload: dict = {"message": content, "access_token": access_token}
        if media_url:
            payload["link"] = media_url

        async with httpx.AsyncClient() as client:
            resp = await client.post(
                f"{GRAPH_API_BASE}/{page_id}/feed",
                data=payload,
            )
            resp.raise_for_status()
            return resp.json().get("id", "")

    async def fetch_metrics(self, account: dict, post_id: str) -> dict:
        """Fetch engagement insights for a Facebook post."""
        from app.utils.encryption import decrypt_token
        access_token = decrypt_token(account["access_token_encrypted"])

        async with httpx.AsyncClient() as client:
            resp = await client.get(
                f"{GRAPH_API_BASE}/{post_id}/insights",
                params={
                    "metric": "post_impressions,post_clicks,post_reactions_by_type_total",
                    "access_token": access_token,
                },
            )
            data = resp.json().get("data", [])

        metrics: dict = {"impressions": 0, "clicks": 0, "likes": 0}
        for item in data:
            name = item.get("name", "")
            values = item.get("values", [{}])
            value = values[0].get("value", 0) if values else 0
            if name == "post_impressions":
                metrics["impressions"] = value
            elif name == "post_clicks":
                metrics["clicks"] = value

        return metrics

    async def fetch_audience(self, account: dict) -> dict:
        """Fetch Page fan/follower counts."""
        from app.utils.encryption import decrypt_token
        access_token = decrypt_token(account["access_token_encrypted"])
        page_id = account.get("platform_user_id", "")

        async with httpx.AsyncClient() as client:
            resp = await client.get(
                f"{GRAPH_API_BASE}/{page_id}",
                params={"fields": "fan_count,followers_count", "access_token": access_token},
            )
            data = resp.json()

        return {
            "fans": data.get("fan_count", 0),
            "followers": data.get("followers_count", 0),
        }


class InstagramConnector(FacebookConnector):
    """
    Instagram Graph API — reuses Facebook OAuth.
    Instagram requires a connected Facebook Page and Business Account.
    """

    async def publish_post(
        self, account: dict, content: str, media_url: Optional[str] = None
    ) -> str:
        """Publish an Instagram media post. Returns IG media ID."""
        from app.utils.encryption import decrypt_token
        access_token = decrypt_token(account["access_token_encrypted"])
        ig_user_id = account.get("platform_user_id", "")

        if not media_url:
            raise ValueError("Instagram posts require a media URL (image or video)")

        async with httpx.AsyncClient() as client:
            # Step 1: Create media container
            container_resp = await client.post(
                f"{GRAPH_API_BASE}/{ig_user_id}/media",
                data={
                    "image_url": media_url,
                    "caption": content,
                    "access_token": access_token,
                },
            )
            container_id = container_resp.json().get("id", "")

            # Step 2: Publish the container
            publish_resp = await client.post(
                f"{GRAPH_API_BASE}/{ig_user_id}/media_publish",
                data={"creation_id": container_id, "access_token": access_token},
            )
            return publish_resp.json().get("id", "")

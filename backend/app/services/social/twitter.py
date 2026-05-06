"""Twitter/X API v2 connector — OAuth 2.0 PKCE."""
import secrets
import hashlib
import base64
from typing import Optional
import httpx
from app.config import settings
from app.services.social.base import BaseSocialConnector
import structlog

logger = structlog.get_logger()

TWITTER_AUTH_URL = "https://twitter.com/i/oauth2/authorize"
TWITTER_TOKEN_URL = "https://api.twitter.com/2/oauth2/token"
TWITTER_API_BASE = "https://api.twitter.com/2"
SCOPES = "tweet.read tweet.write users.read offline.access"


# Temporary in-memory store for PKCE code_verifiers. 
# In production, use Redis with a TTL.
pkce_store = {}


class TwitterConnector(BaseSocialConnector):
    def get_auth_url(self, store_id: str, user_id: str) -> tuple[str, str, str]:
        """Generate PKCE OAuth 2.0 authorization URL."""
        state = secrets.token_urlsafe(16)
        code_verifier = secrets.token_urlsafe(32)
        code_challenge = (
            base64.urlsafe_b64encode(
                hashlib.sha256(code_verifier.encode()).digest()
            )
            .rstrip(b"=")
            .decode()
        )

        # Store these for the callback
        pkce_store[state] = {
            "code_verifier": code_verifier,
            "store_id": store_id,
            "user_id": user_id
        }

        params = {
            "response_type": "code",
            "client_id": settings.twitter_client_id,
            "redirect_uri": "http://localhost:8000/api/v1/auth/twitter/callback",
            "scope": SCOPES,
            "state": state,
            "code_challenge": code_challenge,
            "code_challenge_method": "S256",
        }
        from urllib.parse import urlencode
        url = f"{TWITTER_AUTH_URL}?{urlencode(params)}"
        return url, state, code_verifier

    async def handle_callback(self, code: str, state: str) -> dict:
        """Exchange authorization code for access + refresh tokens."""
        # Retrieve stored PKCE data
        stored = pkce_store.pop(state, None)
        if not stored:
            raise ValueError("Invalid OAuth state or expired session")

        code_verifier = stored["code_verifier"]
        store_id = stored["store_id"]
        user_id = stored["user_id"]

        async with httpx.AsyncClient() as client:
            response = await client.post(
                TWITTER_TOKEN_URL,
                data={
                    "code": code,
                    "grant_type": "authorization_code",
                    "client_id": settings.twitter_client_id,
                    "redirect_uri": "http://localhost:8000/api/v1/auth/twitter/callback",
                    "code_verifier": code_verifier,
                },
                auth=(settings.twitter_client_id, settings.twitter_client_secret),
            )
            response.raise_for_status()
            tokens = response.json()

        # Fetch user info
        async with httpx.AsyncClient() as client:
            user_resp = await client.get(
                f"{TWITTER_API_BASE}/users/me",
                headers={"Authorization": f"Bearer {tokens['access_token']}"},
            )
            user_resp.raise_for_status()
            user_data = user_resp.json().get("data", {})

        return {
            "user_id": user_id,
            "store_id": store_id,
            "platform": "twitter",
            "platform_user_id": user_data.get("id", ""),
            "platform_username": user_data.get("username", ""),
            "access_token": tokens.get("access_token", ""),
            "refresh_token": tokens.get("refresh_token", ""),
        }

    async def publish_post(
        self, account: dict, content: str, media_url: Optional[str] = None
    ) -> str:
        """Create a tweet. Returns the tweet ID."""
        from app.utils.encryption import decrypt_token
        access_token = decrypt_token(account["access_token_encrypted"])

        payload: dict = {"text": content[:280]}
        async with httpx.AsyncClient() as client:
            resp = await client.post(
                f"{TWITTER_API_BASE}/tweets",
                json=payload,
                headers={"Authorization": f"Bearer {access_token}"},
            )
            resp.raise_for_status()
            return resp.json()["data"]["id"]

    async def fetch_metrics(self, account: dict, post_id: str) -> dict:
        """Fetch tweet engagement metrics."""
        from app.utils.encryption import decrypt_token
        access_token = decrypt_token(account["access_token_encrypted"])

        async with httpx.AsyncClient() as client:
            resp = await client.get(
                f"{TWITTER_API_BASE}/tweets/{post_id}",
                params={"tweet.fields": "public_metrics"},
                headers={"Authorization": f"Bearer {access_token}"},
            )
            data = resp.json().get("data", {})
            metrics = data.get("public_metrics", {})

        return {
            "likes": metrics.get("like_count", 0),
            "comments": metrics.get("reply_count", 0),
            "shares": metrics.get("retweet_count", 0),
            "impressions": metrics.get("impression_count", 0),
        }

    async def fetch_audience(self, account: dict) -> dict:
        """Fetch user follower/following counts."""
        from app.utils.encryption import decrypt_token
        access_token = decrypt_token(account["access_token_encrypted"])

        async with httpx.AsyncClient() as client:
            resp = await client.get(
                f"{TWITTER_API_BASE}/users/me",
                params={"user.fields": "public_metrics"},
                headers={"Authorization": f"Bearer {access_token}"},
            )
            data = resp.json().get("data", {})
            metrics = data.get("public_metrics", {})

        return {
            "followers": metrics.get("followers_count", 0),
            "following": metrics.get("following_count", 0),
        }

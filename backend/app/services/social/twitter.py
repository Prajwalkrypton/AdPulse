"""Twitter/X API v2 connector — OAuth 2.0 PKCE."""
import base64
import hashlib
import json
import os
import secrets
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Optional

import httpx
import structlog

from app.config import settings
from app.db.redis_client import redis_client
from app.db.supabase_client import supabase
from app.services.social.base import BaseSocialConnector
from app.utils.encryption import decrypt_token, encrypt_token

logger = structlog.get_logger()

TWITTER_AUTH_URL = "https://x.com/i/oauth2/authorize"
TWITTER_TOKEN_URL = "https://api.twitter.com/2/oauth2/token"
TWITTER_API_BASE = "https://api.twitter.com/2"
SCOPES = "tweet.read tweet.write users.read offline.access"
PKCE_STATE_TTL_SECONDS = 600
TOKEN_REFRESH_SAFETY_SECONDS = 300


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

        params = {
            "response_type": "code",
            "client_id": settings.twitter_client_id,
            "redirect_uri": settings.twitter_redirect_uri,
            "scope": SCOPES,
            "state": state,
            "code_challenge": code_challenge,
            "code_challenge_method": "S256",
        }
        from urllib.parse import urlencode
        url = f"{TWITTER_AUTH_URL}?{urlencode(params)}"
        print(url)
        return url, state, code_verifier

    async def store_pkce_state(self, state: str, code_verifier: str, store_id: str, user_id: str) -> None:
        """Persist PKCE state in Redis with TTL."""

        await redis_client.set(
            f"twitter:pkce:{state}",
            json.dumps({
                "code_verifier": code_verifier,
                "store_id": store_id,
                "user_id": user_id,
            }),
            ttl=PKCE_STATE_TTL_SECONDS,
        )

    async def _pop_pkce_state(self, state: str) -> dict:
        raw = await redis_client.get(f"twitter:pkce:{state}")
        await redis_client.delete(f"twitter:pkce:{state}")
        if not raw:
            raise ValueError("Invalid OAuth state or expired session")
        return json.loads(raw)

    def _parse_expires_at(self, token_payload: dict) -> str | None:
        expires_in = token_payload.get("expires_in")
        if not expires_in:
            return None
        return (datetime.now(timezone.utc) + timedelta(seconds=int(expires_in))).isoformat()

    def _is_expired(self, account: dict) -> bool:
        expires_at = account.get("token_expires_at")
        if not expires_at:
            return False
        try:
            parsed = datetime.fromisoformat(str(expires_at).replace("Z", "+00:00"))
        except ValueError:
            return False
        if parsed.tzinfo is None:
            parsed = parsed.replace(tzinfo=timezone.utc)
        return parsed <= datetime.now(timezone.utc) + timedelta(seconds=TOKEN_REFRESH_SAFETY_SECONDS)

    async def _persist_token_update(self, account: dict, token_payload: dict) -> dict:
        updated = dict(account)
        updated["access_token_encrypted"] = encrypt_token(token_payload["access_token"])
        if token_payload.get("refresh_token"):
            updated["refresh_token_encrypted"] = encrypt_token(token_payload["refresh_token"])
        updated["token_expires_at"] = self._parse_expires_at(token_payload)
        updated["scopes"] = token_payload.get("scope", updated.get("scopes", SCOPES))
        updated["last_sync_at"] = datetime.now(timezone.utc).isoformat()

        if supabase is not None and updated.get("id"):
            supabase.table("social_accounts").update({
                "access_token_encrypted": updated["access_token_encrypted"],
                "refresh_token_encrypted": updated.get("refresh_token_encrypted"),
                "token_expires_at": updated.get("token_expires_at"),
                "scopes": updated.get("scopes"),
                "last_sync_at": updated.get("last_sync_at"),
                "is_active": True,
            }).eq("id", str(updated["id"])).execute()

        return updated

    async def _refresh_access_token(self, account: dict) -> dict:
        refresh_token_encrypted = account.get("refresh_token_encrypted")
        if not refresh_token_encrypted:
            raise ValueError("Missing refresh token")

        refresh_token = decrypt_token(refresh_token_encrypted)

        async with httpx.AsyncClient(timeout=10) as client:
            response = await client.post(
                TWITTER_TOKEN_URL,
                data={
                    "refresh_token": refresh_token,
                    "grant_type": "refresh_token",
                    "client_id": settings.twitter_client_id,
                },
                auth=(settings.twitter_client_id, settings.twitter_client_secret),
            )
            response.raise_for_status()
            token_payload = response.json()

        return await self._persist_token_update(account, token_payload)

    async def _ensure_valid_account(self, account: dict) -> dict:
        if self._is_expired(account):
            return await self._refresh_access_token(account)
        return account

    async def _authenticated_client(self, account: dict) -> httpx.AsyncClient:
        valid_account = await self._ensure_valid_account(account)
        access_token = decrypt_token(valid_account["access_token_encrypted"])
        return httpx.AsyncClient(headers={"Authorization": f"Bearer {access_token}"}, timeout=10)

    async def handle_callback(self, code: str, state: str) -> dict:
        """Exchange authorization code for access + refresh tokens."""
        stored = await self._pop_pkce_state(state)

        code_verifier = stored["code_verifier"]
        store_id = stored["store_id"]
        user_id = stored["user_id"]

        try:
            body = {
                "code": code,
                "grant_type": "authorization_code",
                "client_id": settings.twitter_client_id,
                "redirect_uri": settings.twitter_redirect_uri,
                "code_verifier": code_verifier,
            }
            # Confidential clients (with a secret) use HTTP Basic Auth.
            # Public clients (PKCE-only, no secret) must NOT send Basic Auth.
            use_basic_auth = bool(settings.twitter_client_secret)
            async with httpx.AsyncClient(timeout=10) as client:
                kwargs: dict = {
                    "data": body,
                    **({"auth": (settings.twitter_client_id, settings.twitter_client_secret)} if use_basic_auth else {}),
                }
                response = await client.post(TWITTER_TOKEN_URL, **kwargs)
                if response.status_code == 401 and use_basic_auth:
                    # Retry as public client — some apps registered without confidential flag
                    logger.warning("Basic-auth token exchange returned 401, retrying as public client")
                    response = await client.post(TWITTER_TOKEN_URL, data=body)
                response.raise_for_status()
                tokens = response.json()
        except httpx.HTTPStatusError as he:
            logger.error("Twitter token exchange failed", status_code=he.response.status_code, body=he.response.text)
            raise ValueError(f"Token exchange failed ({he.response.status_code}): check TWITTER_CLIENT_ID/SECRET and redirect URI match")
        except Exception as exc:
            logger.exception("Twitter token exchange error", error=str(exc))
            raise

        async with httpx.AsyncClient(timeout=10) as client:
            user_resp = await client.get(
                f"{TWITTER_API_BASE}/users/me",
                params={"user.fields": "id,username,name,public_metrics"},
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
            "token_expires_at": self._parse_expires_at(tokens),
            "scopes": tokens.get("scope", "").split(),
            "last_sync_at": datetime.now(timezone.utc).isoformat(),
            "is_active": True,
        }

    async def publish_post(self, account: dict, content: str, media_url: Optional[str] = None) -> str:
        """Post a tweet (text-only, with media_url ignored for now)."""
        async with await self._authenticated_client(account) as client:
            tweet_resp = await client.post(
                f"{TWITTER_API_BASE}/tweets",
                json={"text": content},
            )
            tweet_resp.raise_for_status()
            return tweet_resp.json()["data"]["id"]

    async def get_current_profile(self, account: dict) -> dict:
        """Return the authenticated user's profile data."""
        async with await self._authenticated_client(account) as client:
            resp = await client.get(
                f"{TWITTER_API_BASE}/users/me",
                params={"user.fields": "id,name,username,description,public_metrics"},
            )
            resp.raise_for_status()
            data = resp.json().get("data", {})

        return {
            "platform_user_id": data.get("id", ""),
            "platform_username": data.get("username", ""),
            "name": data.get("name", ""),
            "description": data.get("description", ""),
            "public_metrics": data.get("public_metrics", {}),
        }

    async def get_recent_tweets(self, account: dict, max_tweets: int = 10, profile: dict | None = None) -> list:
        """Fetch recent tweets for the authenticated user.

        Returns a list of tweet dicts compatible with `TweetAIAnalyzer` expectations.
        """
        profile = profile or await self.get_current_profile(account)
        user_id = profile.get("platform_user_id")

        if not user_id:
            return []

        async with await self._authenticated_client(account) as client:
            tweets_resp = await client.get(
                f"{TWITTER_API_BASE}/users/{user_id}/tweets",
                params={
                    "max_results": min(max_tweets, 100),
                    "tweet.fields": "public_metrics,created_at",
                },
            )
            tweets_resp.raise_for_status()
            tweets_data = tweets_resp.json().get("data", [])

        tweets_out = []
        for t in tweets_data[:max_tweets]:
            metrics = t.get("public_metrics", {})
            tweets_out.append({
                "id": t.get("id"),
                "text": t.get("text", ""),
                "username": profile.get("platform_username", ""),
                "likes": metrics.get("like_count", 0),
                "retweets": metrics.get("retweet_count", 0),
                "replies": metrics.get("reply_count", 0),
                "comments": [],
                "created_at": t.get("created_at"),
                "public_metrics": metrics,
            })

        return tweets_out

    async def fetch_metrics(self, account: dict, post_id: str) -> dict:
        """Fetch tweet engagement metrics."""
        async with await self._authenticated_client(account) as client:
            resp = await client.get(
                f"{TWITTER_API_BASE}/tweets/{post_id}",
                params={"tweet.fields": "public_metrics"},
            )
            resp.raise_for_status()
            data = resp.json().get("data", {})
            metrics = data.get("public_metrics", {})

        return {
            "likes": metrics.get("like_count", 0),
            "comments": metrics.get("reply_count", 0),
            "shares": metrics.get("retweet_count", 0),
            "impressions": metrics.get("impression_count", 0),
        }

    async def fetch_audience(self, account: dict, profile: dict | None = None) -> dict:
        """Fetch user follower/following counts."""
        profile = profile or await self.get_current_profile(account)
        metrics = profile.get("public_metrics", {}) or {}

        return {
            "followers": metrics.get("followers_count", 0),
            "following": metrics.get("following_count", 0),
            "tweet_count": metrics.get("tweet_count", 0),
            "listed_count": metrics.get("listed_count", 0),
        }

    # -------------------------------------------------------------------------
    # OAuth 1.0a / Bearer Token helpers (static env credentials)
    # -------------------------------------------------------------------------

    def _is_v1_configured(self) -> bool:
        return all([
            settings.twitter_api_key,
            settings.twitter_api_secret,
            settings.twitter_access_token,
            settings.twitter_access_token_secret,
        ])

    async def check_credentials(self) -> dict:
        """Return capability flags without making any API calls."""
        return {
            "can_read": bool(settings.twitter_bearer_token),
            "can_post": self._is_v1_configured(),
            "has_bearer": bool(settings.twitter_bearer_token),
            "has_oauth1a": self._is_v1_configured(),
        }

    async def get_my_profile_v1(self) -> dict:
        """Fetch authenticated user profile via OAuth 1.0a (tweepy). Cached 1 h."""
        import asyncio
        import tweepy  # type: ignore

        cache_key = "twitter:v1:me"
        cached = await redis_client.get(cache_key)
        if cached:
            return json.loads(cached)

        def _call() -> dict:
            client = tweepy.Client(
                consumer_key=settings.twitter_api_key,
                consumer_secret=settings.twitter_api_secret,
                access_token=settings.twitter_access_token,
                access_token_secret=settings.twitter_access_token_secret,
                wait_on_rate_limit=False,
            )
            me = client.get_me(user_fields=["id", "name", "username", "description", "public_metrics"])
            if not me or not me.data:
                raise ValueError("Twitter API returned empty profile")
            d = me.data
            metrics = dict(d.public_metrics) if d.public_metrics else {}
            return {
                "platform_user_id": str(d.id),
                "platform_username": d.username,
                "name": d.name,
                "description": getattr(d, "description", "") or "",
                "public_metrics": metrics,
            }

        result = await asyncio.to_thread(_call)
        await redis_client.set(cache_key, json.dumps(result), ttl=3600)
        return result

    async def get_tweets_v1(self, user_id: str, max_results: int = 10) -> list[dict]:
        """Fetch tweets via Bearer Token (app-only). Cached 15 min."""
        import asyncio
        import tweepy  # type: ignore

        max_results = max(5, min(max_results, 100))
        cache_key = f"twitter:v1:tweets:{user_id}:{max_results}"
        cached = await redis_client.get(cache_key)
        if cached:
            return json.loads(cached)

        def _call() -> list[dict]:
            client = tweepy.Client(bearer_token=settings.twitter_bearer_token, wait_on_rate_limit=False)
            response = client.get_users_tweets(
                int(user_id),
                max_results=max_results,
                tweet_fields=["created_at", "public_metrics", "text"],
            )
            tweets = []
            for tweet in (response.data or []):
                metrics = dict(tweet.public_metrics) if tweet.public_metrics else {}
                tweets.append({
                    "id": str(tweet.id),
                    "text": tweet.text,
                    "likes": metrics.get("like_count", 0),
                    "retweets": metrics.get("retweet_count", 0),
                    "replies": metrics.get("reply_count", 0),
                    "created_at": tweet.created_at.isoformat() if tweet.created_at else None,
                    "public_metrics": metrics,
                })
            return tweets

        tweets = await asyncio.to_thread(_call)
        await redis_client.set(cache_key, json.dumps(tweets), ttl=900)  # 15-min aligned with Twitter's window
        return tweets

    async def publish_with_playwright(self, content: str) -> dict:
        """Post a tweet via the Playwright browser session (no API credits required).

        Uses the same persistent Chromium session as the scraper.
        Returns {"ok": True, "tweet_url": ..., "tweet_id": ...} on success,
        or {"ok": False, "error": ...} on failure.
        """
        import asyncio
        import base64
        import json
        import subprocess
        import sys

        WORKER = Path(__file__).parent / "twitter_post_worker.py"
        headless = os.environ.get("PLAYWRIGHT_HEADLESS", "0") != "0"

        content_b64 = base64.b64encode(content.encode("utf-8")).decode("ascii")

        def _run() -> dict:
            result = subprocess.run(
                [sys.executable, str(WORKER), content_b64, str(headless).lower()],
                capture_output=True, text=True, timeout=60,
            )
            for line in result.stderr.splitlines():
                logger.debug("[pw-post worker] %s", line)
            if not result.stdout.strip():
                return {"ok": False, "error": f"Worker produced no output. stderr: {result.stderr[-300:]}"}
            try:
                return json.loads(result.stdout)
            except Exception:
                return {"ok": False, "error": f"Worker output unparseable: {result.stdout[:200]}"}

        return await asyncio.to_thread(_run)

    async def publish_with_oauth1a(self, content: str) -> str:
        """Post a text-only tweet using OAuth 1.0a static credentials. Returns tweet ID.

        Media upload is omitted — it requires paid Twitter API credits.
        Text-only v2 create_tweet with OAuth 1.0a user auth works on the free tier.
        """
        import asyncio
        import tweepy  # type: ignore

        def _call() -> str:
            client = tweepy.Client(
                consumer_key=settings.twitter_api_key,
                consumer_secret=settings.twitter_api_secret,
                access_token=settings.twitter_access_token,
                access_token_secret=settings.twitter_access_token_secret,
                wait_on_rate_limit=False,
            )
            response = client.create_tweet(text=content)
            if not response or not response.data:
                raise ValueError("Tweet creation returned no data")
            return str(response.data["id"])

        return await asyncio.to_thread(_call)

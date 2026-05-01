"""Abstract base class for social platform connectors."""
from abc import ABC, abstractmethod
from typing import Optional


class BaseSocialConnector(ABC):
    """All social connectors implement this interface."""

    @abstractmethod
    def get_auth_url(self, store_id: str, user_id: str) -> tuple[str, str, str]:
        """
        Return (auth_url, state, code_verifier) for OAuth initiation.
        code_verifier is only used for PKCE flows (Twitter).
        """
        ...

    @abstractmethod
    async def handle_callback(self, code: str, state: str) -> dict:
        """
        Exchange authorization code for tokens.
        Returns a dict ready to upsert into social_accounts table
        (without encryption — caller encrypts before DB write).
        """
        ...

    @abstractmethod
    async def publish_post(self, account: dict, content: str, media_url: Optional[str]) -> str:
        """Publish a post. Returns the platform post ID."""
        ...

    @abstractmethod
    async def fetch_metrics(self, account: dict, post_id: str) -> dict:
        """Fetch engagement metrics for a post."""
        ...

    @abstractmethod
    async def fetch_audience(self, account: dict) -> dict:
        """Fetch audience insights for the account."""
        ...

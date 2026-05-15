"""
Twitter/X scraper — launches twitter_scrape_worker.py in a subprocess.

Why subprocess instead of asyncio.to_thread + sync_playwright?
  uvicorn on Windows uses SelectorEventLoop, which sets the process-wide
  asyncio policy.  sync_playwright() creates its own loop using that same
  policy, and SelectorEventLoop.create_subprocess_exec() raises
  NotImplementedError on Windows.  A subprocess gets a fresh Python runtime
  with the default ProactorEventLoop policy, so Playwright works correctly.
"""
import asyncio
import json
import logging
import os
import sys
from pathlib import Path

logger = logging.getLogger(__name__)

SESSION_DIR = Path(__file__).parent.parent.parent / "playwright_session"
WORKER_SCRIPT = Path(__file__).parent / "twitter_scrape_worker.py"


class TwitterAnalyzer:

    async def scrape_tweets(
        self, query: str, mode: str = "term", max_tweets: int = 5
    ) -> list[dict]:
        """Launch the worker script in a subprocess and return parsed tweets."""
        if not SESSION_DIR.exists():
            logger.warning(
                "Playwright session dir not found: %s — run setup_twitter_session.py first",
                SESSION_DIR,
            )
            return []

        headless = os.environ.get("PLAYWRIGHT_HEADLESS", "0") != "0"

        def _run() -> list[dict]:
            import subprocess  # noqa: PLC0415

            result = subprocess.run(
                [
                    sys.executable,
                    str(WORKER_SCRIPT),
                    query,
                    mode,
                    str(max_tweets),
                    str(headless).lower(),
                ],
                capture_output=True,
                text=True,
                timeout=120,
            )
            if result.stderr:
                for line in result.stderr.strip().splitlines():
                    logger.debug("[scraper worker] %s", line)

            if result.returncode != 0:
                logger.warning(
                    "Scraper worker exited %d: %s",
                    result.returncode,
                    result.stderr[-400:],
                )
                return []

            stdout = result.stdout.strip()
            if not stdout:
                logger.warning("Scraper worker produced no output")
                return []

            try:
                return json.loads(stdout)
            except json.JSONDecodeError as exc:
                logger.warning("Scraper worker bad JSON (%s): %s", exc, stdout[:200])
                return []

        return await asyncio.to_thread(_run)

    # Legacy compat — kept so existing callers don't break
    async def scrape_comments(self, page, tweet_url: str, max_comments: int = 5) -> list[dict]:
        return []

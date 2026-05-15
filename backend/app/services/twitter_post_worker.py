"""
Playwright tweet poster — invoked as subprocess by TwitterConnector.publish_with_playwright.
Uses the saved browser session; no API billing required.

Usage: python twitter_post_worker.py <content_b64> [headless]
Output: JSON to stdout; debug to stderr.
"""
import base64
import json
import sys
import time
from pathlib import Path

SESSION_DIR = Path(__file__).parent.parent.parent / "playwright_session"


def run(content: str, headless: bool) -> dict:
    if not SESSION_DIR.exists():
        return {"ok": False, "error": f"Session missing — run setup_twitter_session.py"}

    from playwright.sync_api import sync_playwright, TimeoutError as PWTimeout

    with sync_playwright() as p:
        ctx = p.chromium.launch_persistent_context(
            user_data_dir=str(SESSION_DIR),
            headless=headless,
            args=["--disable-blink-features=AutomationControlled", "--no-sandbox"],
            user_agent=(
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
                "AppleWebKit/537.36 (KHTML, like Gecko) "
                "Chrome/122.0.0.0 Safari/537.36"
            ),
        )
        try:
            page = ctx.pages[0] if ctx.pages else ctx.new_page()
            page.add_init_script("delete Object.getPrototypeOf(navigator).webdriver")

            # Go directly to compose URL — opens a single modal, no home-feed textarea conflict
            page.goto("https://x.com/compose/tweet", timeout=30_000)

            # Check session still valid
            try:
                page.wait_for_url(lambda u: "compose" in u or "x.com" in u, timeout=8_000)
            except Exception:
                pass
            if "login" in page.url or "i/flow" in page.url:
                return {"ok": False, "error": "Session expired — re-run setup_twitter_session.py"}

            # Wait for compose textarea (single element at this URL)
            compose = page.get_by_role("textbox", name="Post text")
            try:
                compose.wait_for(timeout=12_000)
            except PWTimeout:
                return {"ok": False, "error": "Compose box not found — Twitter may have changed its UI."}

            # Twitter uses Draft.js — fill() doesn't trigger its events.
            # execCommand('insertText') fires the right synthetic input events.
            compose.click()
            page.evaluate(
                "(el, text) => { el.focus(); document.execCommand('insertText', false, text); }",
                [compose.element_handle(), content],
            )
            time.sleep(0.6)

            # Wait for Post button to become enabled
            post_btn = page.locator('[data-testid="tweetButtonInline"]').first
            try:
                # poll until enabled (max 6s)
                for _ in range(12):
                    if post_btn.get_attribute("aria-disabled") != "true":
                        break
                    time.sleep(0.5)
            except Exception:
                pass

            post_btn.click(force=True)

            # Wait for dialog to close
            try:
                compose.wait_for(state="detached", timeout=12_000)
            except PWTimeout:
                pass

            time.sleep(1.2)

            # Get newest tweet URL from timeline
            tweet_url: str | None = None
            tweet_id: str | None = None
            try:
                page.goto("https://x.com/home", timeout=20_000)
                page.wait_for_selector("article", timeout=10_000)
                for lnk in page.locator('article a[href*="/status/"]').all()[:5]:
                    href = lnk.get_attribute("href") or ""
                    if "/status/" in href:
                        tweet_url = ("https://x.com" + href) if href.startswith("/") else href
                        tweet_id = href.split("/status/")[-1].split("?")[0]
                        break
            except Exception:
                pass

            return {"ok": True, "tweet_url": tweet_url, "tweet_id": tweet_id}

        except Exception as exc:
            return {"ok": False, "error": str(exc)}
        finally:
            ctx.close()


if __name__ == "__main__":
    if len(sys.argv) < 2:
        print(json.dumps({"ok": False, "error": "Usage: twitter_post_worker.py <content_b64> [headless]"}))
        sys.exit(1)

    _content = base64.b64decode(sys.argv[1]).decode("utf-8")
    _headless = (sys.argv[2].lower() == "true") if len(sys.argv) > 2 else False

    result = run(_content, _headless)
    print(json.dumps(result))

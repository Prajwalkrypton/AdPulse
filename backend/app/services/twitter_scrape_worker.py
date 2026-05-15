"""
Standalone Playwright scraper — invoked as a subprocess by twitter_scraper.py.
Runs in its own process so it gets a fresh event loop unaffected by uvicorn's
SelectorEventLoop policy (which blocks asyncio.create_subprocess_exec on Windows).

Usage (internal):
    python twitter_scrape_worker.py <query> <mode> <max_tweets> [headless]
Output: JSON array of tweet dicts to stdout; errors to stderr.
"""
import json
import re
import sys
from pathlib import Path

SESSION_DIR = Path(__file__).parent.parent.parent / "playwright_session"


def parse_metric(value: str) -> int:
    value = (value or "0").strip().upper()
    try:
        if value.endswith("K"):
            return int(float(value[:-1]) * 1_000)
        if value.endswith("M"):
            return int(float(value[:-1]) * 1_000_000)
        return int(value.replace(",", ""))
    except Exception:
        return 0


def scrape_comments(page, tweet_url: str, max_comments: int = 5) -> list[dict]:
    comments = []
    try:
        page.goto(tweet_url, timeout=20_000)
        page.wait_for_selector("article", timeout=12_000)
        articles = page.query_selector_all("article")
        for article in articles[1: max_comments + 1]:
            try:
                text_el = article.query_selector('[data-testid="tweetText"]')
                text = text_el.inner_text() if text_el else ""
                user_el = article.query_selector('[data-testid="User-Name"]')
                raw = user_el.inner_text() if user_el else "unknown"
                m = re.search(r"@\w+", raw)
                username = m.group(0) if m else raw.split("\n")[0]
                if text:
                    comments.append({"username": username, "text": text})
            except Exception:
                continue
    except Exception as exc:
        print(f"[worker] comment scrape error {tweet_url}: {exc}", file=sys.stderr)
    return comments


def run(query: str, mode: str, max_tweets: int, headless: bool) -> list[dict]:
    if not SESSION_DIR.exists():
        print(f"[worker] session dir not found: {SESSION_DIR}", file=sys.stderr)
        return []

    if mode == "hashtag":
        url = f"https://x.com/search?q=%23{query}&src=typed_query"
    elif mode == "user":
        url = f"https://x.com/{query.lstrip('@')}"
    else:
        url = f"https://x.com/search?q={query}&src=typed_query"

    tweets: list[dict] = []

    from playwright.sync_api import sync_playwright  # noqa: PLC0415

    with sync_playwright() as p:
        context = p.chromium.launch_persistent_context(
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
            page = context.pages[0] if context.pages else context.new_page()
            page.add_init_script("delete Object.getPrototypeOf(navigator).webdriver")
            page.goto(url, timeout=30_000)

            try:
                page.wait_for_selector("article", timeout=15_000)
            except Exception:
                print(f"[worker] no articles at {url} — session may be logged out", file=sys.stderr)
                return []

            articles = page.query_selector_all("article")
            print(f"[worker] found {len(articles)} articles", file=sys.stderr)

            for article in articles[:max_tweets]:
                try:
                    text_el = article.query_selector('[data-testid="tweetText"]')
                    text = text_el.inner_text() if text_el else ""

                    user_el = article.query_selector('[data-testid="User-Name"]')
                    raw_u = user_el.inner_text() if user_el else "unknown"
                    m = re.search(r"@\w+", raw_u)
                    username = m.group(0) if m else raw_u.split("\n")[0]

                    like_el  = article.query_selector('[data-testid="like"]')
                    reply_el = article.query_selector('[data-testid="reply"]')
                    rt_el    = article.query_selector('[data-testid="retweet"]')
                    time_el  = article.query_selector("time")

                    tweet_url_found: str | None = None
                    for link in article.query_selector_all('a[href*="/status/"]'):
                        href = link.get_attribute("href") or ""
                        if "/status/" in href:
                            tweet_url_found = "https://x.com" + href
                            break

                    comments: list[dict] = []
                    if tweet_url_found:
                        cpage = context.new_page()
                        try:
                            comments = scrape_comments(cpage, tweet_url_found)
                        finally:
                            cpage.close()

                    tweet_id = (tweet_url_found or "").split("/status/")[-1].split("?")[0]
                    timestamp = time_el.get_attribute("datetime") if time_el else None

                    tweets.append({
                        "id": tweet_id,
                        "username": username,
                        "text": text,
                        "likes":    parse_metric(like_el.inner_text()  if like_el  else "0"),
                        "retweets": parse_metric(rt_el.inner_text()    if rt_el    else "0"),
                        "replies":  parse_metric(reply_el.inner_text() if reply_el else "0"),
                        "comments": comments,
                        "created_at": timestamp,
                        "timestamp": timestamp,
                        "url": tweet_url_found,
                        "hashtags": re.findall(r"#\w+", text),
                        "public_metrics": {
                            "like_count":    parse_metric(like_el.inner_text()  if like_el  else "0"),
                            "retweet_count": parse_metric(rt_el.inner_text()    if rt_el    else "0"),
                            "reply_count":   parse_metric(reply_el.inner_text() if reply_el else "0"),
                        },
                    })
                except Exception as exc:
                    print(f"[worker] tweet parse error: {exc}", file=sys.stderr)
                    continue
        finally:
            context.close()

    print(f"[worker] returning {len(tweets)} tweets", file=sys.stderr)
    return tweets


if __name__ == "__main__":
    if len(sys.argv) < 4:
        print("Usage: twitter_scrape_worker.py <query> <mode> <max_tweets> [headless]", file=sys.stderr)
        sys.exit(1)

    _query     = sys.argv[1]
    _mode      = sys.argv[2]
    _max       = int(sys.argv[3])
    _headless  = (sys.argv[4].lower() == "true") if len(sys.argv) > 4 else False

    result = run(_query, _mode, _max, _headless)
    print(json.dumps(result))

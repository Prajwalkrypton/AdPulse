from playwright.async_api import async_playwright
import re


class TwitterAnalyzer:

    def parse_metric(self, value: str) -> int:

        value = value.strip().upper()

        if value.endswith("K"):
            return int(float(value[:-1]) * 1000)

        if value.endswith("M"):
            return int(float(value[:-1]) * 1000000)

        try:
            return int(value.replace(",", ""))
        except:
            return 0

    async def scrape_comments(
        self,
        page,
        tweet_url: str,
        max_comments: int = 5
    ):

        comments = []

        try:

            await page.goto(tweet_url)

            await page.wait_for_selector("article", timeout=15000)

            articles = await page.query_selector_all("article")

            # Skip original tweet
            for article in articles[1:max_comments + 1]:

                try:

                    text_element = await article.query_selector(
                        '[data-testid="tweetText"]'
                    )

                    text = (
                        await text_element.inner_text()
                        if text_element else ""
                    )

                    user_element = await article.query_selector(
                        '[data-testid="User-Name"]'
                    )

                    raw_username = (
                        await user_element.inner_text()
                        if user_element else "unknown"
                    )

                    match = re.search(r'@\w+', raw_username)

                    username = (
                        match.group(0)
                        if match
                        else raw_username.split("\n")[0]
                    )

                    comments.append({
                        "username": username,
                        "text": text
                    })

                except Exception as e:
                    print("Comment parse error:", str(e))
                    continue

        except Exception as e:
            print("Comment scrape error:", str(e))

        return comments

    async def scrape_tweets(
        self,
        query: str,
        mode: str = "term",
        max_tweets: int = 1
    ):

        tweets = []

        search_query = query

        if mode == "hashtag":

            search_query = f"%23{query}"

            url = f"https://x.com/search?q={search_query}&src=typed_query"

        elif mode == "user":

            username = query.replace("@", "")

            url = f"https://x.com/{username}"

        else:

            url = f"https://x.com/search?q={search_query}&src=typed_query"

    

        async with async_playwright() as p:

            context = await p.chromium.launch_persistent_context(
                user_data_dir="playwright_session",
                headless=True
            )

            page = context.pages[0] if context.pages else await context.new_page()

            await page.goto(url)

            print("Current URL:", page.url)

            await page.wait_for_selector("article", timeout=15000)

            articles = await page.query_selector_all("article")

            print("Articles found:", len(articles))

            for article in articles[:max_tweets]:

                try:

                    # Tweet text
                    text_element = await article.query_selector(
                        '[data-testid="tweetText"]'
                    )

                    text = (
                        await text_element.inner_text()
                        if text_element else ""
                    )

                    # Username
                    user_element = await article.query_selector(
                        '[data-testid="User-Name"]'
                    )

                    raw_username = (
                        await user_element.inner_text()
                        if user_element else "unknown"
                    )

                    match = re.search(r'@\w+', raw_username)

                    username = (
                        match.group(0)
                        if match
                        else raw_username.split("\n")[0]
                    )

                    # Likes
                    like_element = await article.query_selector(
                        '[data-testid="like"]'
                    )

                    likes = (
                        await like_element.inner_text()
                        if like_element else "0"
                    )

                    # Replies
                    reply_element = await article.query_selector(
                        '[data-testid="reply"]'
                    )

                    replies = (
                        await reply_element.inner_text()
                        if reply_element else "0"
                    )

                    # Retweets
                    retweet_element = await article.query_selector(
                        '[data-testid="retweet"]'
                    )

                    retweets = (
                        await retweet_element.inner_text()
                        if retweet_element else "0"
                    )

                    # Timestamp
                    time_element = await article.query_selector("time")

                    timestamp = (
                        await time_element.get_attribute("datetime")
                        if time_element else None
                    )

                    # Tweet URL
                    tweet_url = None

                    links = await article.query_selector_all('a[href*="/status/"]')

                    for link in links:

                        href = await link.get_attribute("href")

                        if href and "/status/" in href:

                            tweet_url = "https://x.com" + href
                            print("Tweet URL:", tweet_url)
                            break

                    # Hashtags
                    hashtags = re.findall(r"#\w+", text)

                    # Scrape comments/replies
                    comments = []

                    if tweet_url:

                        comment_page = await context.new_page()

                        comments = await self.scrape_comments(
                            comment_page,
                            tweet_url,
                            max_comments=5
                        )

                        await comment_page.close()

                    tweets.append({
                        "username": username,
                        "text": text,
                        "likes": self.parse_metric(likes),
                        "retweets": self.parse_metric(retweets),
                        "replies": self.parse_metric(replies),
                        "timestamp": timestamp,
                        "url": tweet_url,
                        "hashtags": hashtags,
                        "comments": comments
                    })

                except Exception as e:
                    print("Tweet parse error:", str(e))
                    continue

            await context.close()

        return tweets
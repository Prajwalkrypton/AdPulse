from groq import Groq
import json
from typing import List, Dict
from app.config import settings


class TweetAIAnalyzer:

    def __init__(self):



        self.groq = Groq(
            api_key=settings.groq_api_key
        )

    def _clean_json_response(self, text: str) -> Dict:

        text = text.strip()

        if text.startswith("```json"):
            text = text[7:]

        if text.startswith("```"):
            text = text[3:]

        if text.endswith("```"):
            text = text[:-3]

        return json.loads(text.strip())

    async def analyze_tweets(
        self,
        tweets: List[Dict]
    ) -> Dict:

        tweet_summary = "\n\n".join([
            f"Tweet {i+1}:\n"
            f"Author: {t['username']}\n"
            f"Text: {t['text']}\n"
            f"Engagement: {t['likes']} likes, "
            f"{t['retweets']} RTs, "
            f"{t['replies']} replies\n"
            f"Top Comments: "
            f"{', '.join([c.get('text', '')[:100] for c in t.get('comments', [])[:3]])}"
            for i, t in enumerate(tweets[:10])
        ])

        prompt = f"""
Analyze these tweets and provide insights.

Return ONLY valid JSON.

{tweet_summary}

{{
  "sentiment_overview": "overall sentiment",
  "key_themes": ["theme1", "theme2"],
  "engagement_insights": "engagement analysis",
  "audience_sentiment": "audience reaction",
  "content_gaps": "missing opportunities",
  "recommendations": ["rec1", "rec2"],
  "best_posting_strategy": "posting strategy",
  "trending_topics": ["topic1", "topic2"]
}}
"""

        # ---------- PRIMARY: GROQ ----------
        try:

            response = self.groq.chat.completions.create(
                model="llama-3.3-70b-versatile",
                messages=[
                    {
                        "role": "user",
                        "content": prompt
                    }
                ],
                temperature=0.7,
                max_tokens=1000
            )

            content = response.choices[0].message.content

            return self._clean_json_response(content)

        except Exception as e:

            print(f"Groq error: {e}")

            return {
                "sentiment_overview": "analysis unavailable",
                "key_themes": [],
                "engagement_insights": "analysis unavailable",
                "audience_sentiment": "unknown",
                "content_gaps": "analysis unavailable",
                "recommendations": [],
                "best_posting_strategy": "analysis unavailable",
                "trending_topics": [],
            }

    async def generate_tweet_caption(
        self,
        query: str,
        analysis: Dict,
        tweets: List[Dict],
        tone: str = "professional",
        max_length: int = 280,
    ) -> Dict:

        tweet_summary = "\n\n".join([
            f"Tweet {i + 1}: {t.get('username', 'unknown')} — {t.get('text', '')[:220]}"
            for i, t in enumerate(tweets[:5])
        ])

        prompt = f"""
Write a ready-to-post Twitter/X caption based on the analytics below.

Rules:
- Return ONLY valid JSON.
- Keep the caption under {max_length} characters.
- Match this tone: {tone}.
- Make it sound like a brand post, not a report.
- Include 1-3 relevant hashtags only if they fit naturally.

Query/topic: {query}

Analytics:
{json.dumps(analysis, indent=2, ensure_ascii=True)}

Tweet samples:
{tweet_summary}

Return this JSON shape:
{{
  "caption": "",
  "hashtags": ["#tag1", "#tag2"],
  "cta": "",
  "posting_note": ""
}}
"""

        try:

            response = self.groq.chat.completions.create(
                model="llama-3.3-70b-versatile",
                messages=[
                    {
                        "role": "user",
                        "content": prompt
                    }
                ],
                temperature=0.7,
                max_tokens=500
            )

            content = response.choices[0].message.content

            return self._clean_json_response(content)

        except Exception as e:

            print(f"Caption generation error: {e}")

            fallback_caption = f"{query}: here’s what the latest Twitter activity is showing."
            if len(fallback_caption) > max_length:
                fallback_caption = fallback_caption[: max_length - 3].rstrip() + "..."

            return {
                "caption": fallback_caption,
                "hashtags": [],
                "cta": "",
                "posting_note": "fallback caption",
            }

    async def analyze_comments(
        self,
        comments: List[Dict]
    ) -> Dict:

        if not comments:
            return {
                "overall_sentiment": "neutral",
                "themes": []
            }

        comment_text = "\n".join([
            c.get("text", "")
            for c in comments[:20]
        ])

        prompt = f"""
Analyze sentiment of these comments.

Return ONLY valid JSON.

{comment_text}

{{
  "overall_sentiment": "positive/negative/neutral/mixed",
  "sentiment_breakdown": {{
    "positive": 0,
    "negative": 0,
    "neutral": 0
  }},
  "common_concerns": ["concern1", "concern2"],
  "positive_signals": ["signal1", "signal2"]
}}
"""

        try:

            response = self.groq.chat.completions.create(
                model="llama-3.3-70b-versatile",
                messages=[
                    {
                        "role": "user",
                        "content": prompt
                    }
                ],
                temperature=0.5,
                max_tokens=800
            )

            content = response.choices[0].message.content

            return self._clean_json_response(content)

        except Exception as e:

            print(f"Comment analysis error: {e}")

            return {
                "overall_sentiment": "unknown"
            }
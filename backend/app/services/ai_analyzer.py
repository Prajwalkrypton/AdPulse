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
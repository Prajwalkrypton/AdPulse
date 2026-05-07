from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from typing import List, Optional, Literal
from app.services.twitter_scraper import TwitterAnalyzer
from app.services.ai_analyzer import TweetAIAnalyzer

router = APIRouter(prefix="/twitter", tags=["Twitter Analytics"])

class ScrapeRequest(BaseModel):
    query: str
    mode: Literal["hashtag", "user", "term"] = "hashtag" # hashtag, user, term
    max_tweets: int = 1

class AnalysisResponse(BaseModel):
    tweets: List[dict]
    analysis: dict
    comment_sentiment: dict

@router.post("/analyze", response_model=AnalysisResponse)
async def analyze_tweets(request: ScrapeRequest):
    """Scrape tweets and generate AI insights"""
    
    scraper = TwitterAnalyzer()
    analyzer = TweetAIAnalyzer()
    
    # Scrape tweets
    tweets = await scraper.scrape_tweets(
        query=request.query,
        mode=request.mode,
        max_tweets=request.max_tweets
    )
    
    if not tweets:
        raise HTTPException(400, "No tweets found")
    
    # AI analysis
    analysis = await analyzer.analyze_tweets(tweets)
    
    # Comment sentiment
    all_comments = []
    for tweet in tweets:
        all_comments.extend(tweet.get('comments', []))
    
    comment_sentiment = await analyzer.analyze_comments(all_comments)
    
    return {
        "tweets": tweets,
        "analysis": analysis,
        "comment_sentiment": comment_sentiment
    }

@router.get("/profile/{username}")
async def get_profile(username: str):
    """Get profile stats"""
    scraper = TwitterAnalyzer()
    return scraper.get_profile(username)
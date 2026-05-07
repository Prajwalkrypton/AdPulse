# Twitter Analytics & AI Scraping Pipeline

## Overview

A Twitter/X analytics pipeline was integrated into AdPulse to support:

- Live tweet scraping
- User/profile-based tweet analysis
- Hashtag and keyword tracking
- Comment/reply extraction
- AI-powered sentiment analysis
- Audience insight generation
- Trend identification
- Frontend dashboard visualization

The pipeline combines:

- Playwright browser automation
- FastAPI backend APIs
- Groq LLM analysis
- React/TanStack frontend dashboard integration

---

# High-Level Architecture

```text
Frontend Dashboard
        ↓
FastAPI Twitter Analytics API
        ↓
Playwright Twitter Scraper
        ↓
Structured Tweet + Comment Extraction
        ↓
Groq AI Analysis Engine
        ↓
Sentiment + Trend Insights
        ↓
Frontend Visualization
```

---

# Files Added

## Backend

### Services

- `backend/app/services/twitter_scraper.py`
- `backend/app/services/ai_analyzer.py`

### Routers

- `backend/app/routers/twitter_analytics.py`

### Browser Session Storage

- `backend/playwright_session/`

---

## Frontend

### Routes

- `adpulse-webapp/src/routes/dashboard.twitter_analytics.tsx`

---

# Files Modified

## Backend

- `backend/app/main.py`
- `backend/app/config.py`

## Frontend

- `adpulse-webapp/src/routes/dashboard.tsx`

---

# Step-by-Step Changes

---

# Step 1 — Twitter Scraper Service

## File Added

```text
backend/app/services/twitter_scraper.py
```

## Features Implemented

- Playwright-based browser automation
- Persistent login session support
- Twitter/X scraping using authenticated browser state
- Search support for:
  - Keywords
  - Hashtags
  - User profiles

## Extracted Metadata

Each tweet now includes:

```json
{
  "username": "@user",
  "text": "tweet text",
  "likes": "1.2K",
  "retweets": "450",
  "replies": "89",
  "timestamp": "ISO timestamp",
  "url": "tweet link",
  "hashtags": ["#AI"],
  "comments": []
}
```

---

# Step 2 — Persistent Playwright Session

## Folder Added

```text
backend/playwright_session/
```

## Purpose

Stores authenticated browser session data locally so login is preserved between runs.

## Result

- Avoids repeated Twitter/X login
- Enables authenticated scraping
- Supports headless scraping after first login

---

# Step 3 — Comment/Reply Scraping

## Features Added

- Tweet URL extraction
- Automatic navigation into tweet pages
- Reply/comment extraction
- Nested metadata parsing for comments

## Result

The pipeline now captures audience reactions instead of only top-level tweets.

---

# Step 4 — AI Analysis Service

## File Added

```text
backend/app/services/ai_analyzer.py
```

## Features Implemented

### Tweet Analysis

- Sentiment overview
- Audience sentiment analysis
- Engagement insights
- Trend extraction
- Posting strategy suggestions
- Recommendation generation

### Comment Analysis

- Reply sentiment analysis
- Common concern extraction
- Positive/negative signal detection

## AI Stack

### Groq

Used for:
- Fast inference
- Sentiment analysis
- Structured JSON generation

### Gemini

Reserved for:
- Future ad generation workflows
- Creative content generation

---

# Step 5 — Twitter Analytics API Router

## File Added

```text
backend/app/routers/twitter_analytics.py
```

## Endpoint Added

### Analyze Tweets

```http
POST /api/v1/twitter/analyze
```

## Request Body

```json
{
  "query": "AI",
  "mode": "term",
  "max_tweets": 5
}
```

## Supported Modes

| Mode | Description |
|---|---|
| `term` | Keyword-based search |
| `hashtag` | Hashtag tracking |
| `user` | User/profile scraping |

## Response Includes

- Scraped tweets
- Comments/replies
- AI insights
- Sentiment analysis

---

# Step 6 — FastAPI Integration

## File Modified

```text
backend/app/main.py
```

## Changes

- Registered Twitter analytics router
- Enabled new API routes under `/api/v1/twitter`

---

# Step 7 — Environment & Config Updates

## File Modified

```text
backend/app/config.py
```

## Added Environment Variables

### AI APIs

```env
GROQ_API_KEY=
GEMINI_API_KEY=
```

### Twitter APIs

```env
TWITTER_API_KEY=
TWITTER_API_SECRET=
TWITTER_BEARER_TOKEN=
```

---

# Step 8 — Frontend Twitter Analytics Dashboard

## File Added

```text
adpulse-webapp/src/routes/dashboard.twitter_analytics.tsx
```

## Features Implemented

### Search Controls

- Search input
- Mode selection
- Tweet count selection

### Analytics Dashboard

- Sentiment overview
- Audience insights
- Trending topics
- AI recommendations
- Engagement analysis

### Tweet Visualization

- Tweet cards
- Hashtag display
- Engagement metrics
- Comment previews
- Direct tweet links

---

# Step 9 — Sidebar Integration

## File Modified

```text
adpulse-webapp/src/routes/dashboard.tsx
```

## Changes

Added new dashboard navigation item:

```text
Twitter Analytics
```

## Result

The analytics page is now accessible directly from the dashboard sidebar.

---

# Step 10 — Sentiment Visualization

## Features Added

Frontend sentiment visualization includes:

- Sentiment score meter
- Positive/negative indicator
- AI-driven audience sentiment display

## Result

The dashboard now provides visual analytics instead of text-only insights.

---

# Final Result

The system now supports:

- Live Twitter/X scraping
- Authenticated browser automation
- User/profile scraping
- Hashtag tracking
- Reply/comment extraction
- AI-powered analytics
- Sentiment visualization
- Interactive dashboard integration

The Twitter analytics pipeline is now fully integrated into the AdPulse platform.

# Running the Twitter Analytics Pipeline

## 1. Install Backend Dependencies

Navigate to the backend directory:

```bash
cd backend
```

Install requirements:

```bash
pip install -r requirements.txt
```

---

# 2. Install Playwright Browsers

Playwright requires browser binaries separately.

Run:

```bash
playwright install
```

This installs Chromium used for Twitter/X scraping.

---

# 3. Configure Environment Variables

Create/update:

```text
backend/.env
```

Add required API keys:

```env
# AI APIs
GROQ_API_KEY=your_groq_api_key
GEMINI_API_KEY=your_gemini_api_key

# Twitter/X APIs (optional for future official integrations)
TWITTER_API_KEY=
TWITTER_API_SECRET=
TWITTER_BEARER_TOKEN=
```

---

# 4. Start Backend Server

Run FastAPI backend:

```bash
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

Backend runs at:

```text
http://localhost:8000
```

---

# 5. First-Time Twitter/X Login

The scraper uses a persistent Playwright browser session.

On the first run:

- A browser window opens
- Log into Twitter/X manually
- The session is saved automatically

Session data is stored in:

```text
backend/playwright_session/
```

Future runs reuse the saved login.

---

# 6. Test API in Swagger UI

Open:

```text
http://localhost:8000/docs
```

Test endpoint:

```http
POST /api/v1/twitter/analyze
```

Example request:

```json
{
  "query": "AI",
  "mode": "term",
  "max_tweets": 5
}
```

---

# 7. Start Frontend

Navigate to frontend:

```bash
cd adpulse-webapp
```

Install dependencies:

```bash
npm install
```

Run frontend:

```bash
npm run dev
```

Frontend runs at:

```text
http://localhost:5173
```

---

# 8. Open Twitter Analytics Dashboard

Navigate to:

```text
/dashboard/twitter_analytics
```

Features available:

- Twitter/X scraping
- Hashtag tracking
- User/profile analysis
- Comment sentiment analysis
- AI-generated insights
- Trending topic extraction
- Sentiment visualization
- Engagement analytics

---

# Notes

## Persistent Login

The scraper reuses the stored Playwright session:

```text
backend/playwright_session/
```

Do not delete this folder unless re-login is required.

---

## Headless Scraping

After initial login, Playwright can run headless:

```python
headless=True
```

inside:

```text
twitter_scraper.py
```

---

## Supported Search Modes

| Mode | Description |
|---|---|
| `term` | Keyword search |
| `hashtag` | Hashtag analysis |
| `user` | Profile/user scraping |

---

# Current Stack

| Component | Technology |
|---|---|
| Backend API | FastAPI |
| Scraping | Playwright |
| AI Analysis | Groq |
| AI Generation | Gemini |
| Frontend | React + TanStack Router |
| Visualization | Tailwind UI |
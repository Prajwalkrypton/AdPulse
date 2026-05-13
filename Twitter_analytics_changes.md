# AdPulse Twitter/X Integration + Analytics Implementation Handoff

## Overview

This implementation adds **Twitter/X account integration, analytics, AI caption generation, and tweet publishing** into AdPulse.

The system allows a logged-in AdPulse user to:

- Connect their Twitter/X account via OAuth 2.0 PKCE
- Store encrypted access + refresh tokens in Supabase
- Fetch analytics from the connected Twitter account
- Run AI analysis on recent tweets
- Generate AI tweet captions using Groq
- Publish tweets back to Twitter/X

This replaces the earlier scraping-based analytics approach with a cleaner API-based architecture.

---

# Architecture Overview

Flow:

```text
Clerk Login
    ↓
Internal user resolution (Supabase users table)
    ↓
Twitter OAuth connect
    ↓
OAuth callback
    ↓
Encrypted token storage in social_accounts
    ↓
Twitter analytics fetch
    ↓
AI analysis
    ↓
Caption generation
    ↓
Publish to Twitter

1. app/services/social/twitter.py
Purpose

Core Twitter/X integration service.

Handles:

OAuth 2.0 PKCE flow
Token exchange
Token decryption
Twitter API requests
Tweet publishing
Analytics fetch
Key functionality
OAuth URL generation

Method:

get_auth_url()

Builds:

https://x.com/i/oauth2/authorize

Includes:

client_id
redirect_uri
scopes
state
PKCE code challenge
PKCE state storage

Methods:

store_pkce_state()
get_pkce_state()
delete_pkce_state()

Stores temporary OAuth state in Redis.

Purpose:

Prevent invalid callback requests and validate OAuth flow.

OAuth callback token exchange

Method:

handle_callback()

Responsibilities:

validate OAuth state
exchange authorization code for tokens
fetch connected Twitter profile
prepare account data for DB storage

Returns:

{
    "user_id": ...,
    "platform": "twitter",
    "platform_user_id": ...,
    "platform_username": ...,
    "access_token": ...,
    "refresh_token": ...,
    "scopes": [...]
}
Tweet publishing

Method:

publish_post()

Uses:

POST /2/tweets

Publishes text tweets using connected account credentials.

Analytics fetch

Methods:

get_current_profile()
get_recent_tweets()
fetch_metrics()
fetch_audience()

Purpose:

Fetch real analytics from connected Twitter account.

Important fixes made
OAuth endpoint fix

Old:

https://twitter.com/i/oauth2/authorize

New:

https://x.com/i/oauth2/authorize

Reason:

Twitter domain login behaved inconsistently.

Scope serialization fix

Bug:

Twitter returned:

"tweet.write users.read tweet.read offline.access"

DB expected:

["tweet.write", "users.read", "tweet.read", "offline.access"]

Fix:

scope_string.split()

before DB insert.

2. app/routers/auth.py
Purpose

Social account connection + OAuth callback routing.

Handles:

starting Twitter OAuth
Twitter callback
linked account listing
account unlinking
Endpoints
Start Twitter OAuth
/auth/twitter/authorize

Creates authorization URL and redirects user to Twitter/X.

Twitter callback
/auth/twitter/callback

Handles:

successful OAuth authorization
cancellation
token encryption
social account DB upsert
List linked social accounts
/auth/social-accounts/{user_id}

Used by frontend settings page.

Returns linked accounts.

Important fixes made
OAuth cancellation handling

Old behavior:

Canceling Twitter auth caused:

422 Missing code

Fix:

Callback now accepts:

error
code
state

and redirects gracefully.

Internal user resolution

Problem:

Authenticated Clerk user existed but no internal DB row existed.

Result:

404 user not found

Fix:

Backend resolves:

Clerk ID → internal UUID

and auto-creates missing internal users when necessary.

3. app/services/clerk_auth.py
Purpose

Authentication middleware.

Validates Clerk JWT tokens.

Returns authenticated user identity.

Main function
get_current_user()

Returns:

user_xxxxx

(Clerk user ID)

Used by:

Twitter analytics
publishing
auth routes
Important note

This returns Clerk IDs, not internal UUIDs.

Backend must always resolve:

Clerk ID → internal UUID

before DB lookups.

4. app/routers/twitter_analytics.py
Purpose

Twitter analytics API endpoints.

Provides:

analytics
AI caption generation
tweet publishing
Endpoints
/twitter/analyze

Flow:

authenticate user
→ resolve internal UUID
→ fetch linked Twitter account
→ fetch profile
→ fetch recent tweets
→ fetch engagement metrics
→ normalize tweets
→ AI analysis

Returns:

{
    "profile": ...,
    "tweets": ...,
    "analysis": ...,
    "audience_metrics": ...
}
/twitter/caption

Uses:

TweetAIAnalyzer.generate_tweet_caption()

Input:

analytics
tweets
tone

Returns:

{
    "caption": ...,
    "hashtags": [...],
    "cta": ...,
    "posting_note": ...
}
/twitter/publish

Flow:

authenticate user
→ linked account lookup
→ decrypt access token
→ publish tweet
Architecture change

Old:

Scrape arbitrary hashtags/users/queries

New:

Analyze connected Twitter account only

Much cleaner.

5. app/services/ai_analyzer.py
Purpose

AI processing layer.

Uses Groq for:

tweet analysis
engagement interpretation
recommendations
caption generation
Key methods
Tweet analysis
analyze_tweets()

Outputs:

engagement insights
content observations
posting recommendations
Caption generation
generate_tweet_caption()

Creates optimized tweets based on analytics.

6. app/config.py
Purpose

Environment-based application configuration.

Relevant settings

Twitter:

twitter_client_id
twitter_client_secret
twitter_redirect_uri

Groq:

groq_api_key

Encryption:

encryption_key

Clerk:

clerk_jwks_url
clerk_issuer
clerk_audience
7. dashboard.settings.tsx
Purpose

Frontend Twitter connection UI.

Handles:

connect Twitter button
linked account display
OAuth flow start
API usage

Fetch linked accounts:

/auth/social-accounts/{user_id}

Start OAuth:

/auth/twitter/authorize
8. dashboard.twitter_analytics.tsx
Purpose

Frontend Twitter analytics dashboard.

Provides UI for:

analytics fetch
AI analysis display
caption generation
tweet publishing
Flow
Analyze
→ backend analytics
→ show insights
→ generate caption
→ publish
Database Tables
users

Internal application users.

Important columns:

id (UUID)
clerk_id
email
full_name
avatar_url
plan
onboarding_completed

Purpose:

Map Clerk users to internal users.

social_accounts

Connected social platforms.

Important columns:

user_id
platform
platform_user_id
platform_username
access_token_encrypted
refresh_token_encrypted
token_expires_at
scopes
last_sync_at
is_active

Purpose:

Store connected Twitter/X accounts.

Required Environment Variables

Backend .env

TWITTER_CLIENT_ID=
TWITTER_CLIENT_SECRET=
TWITTER_REDIRECT_URI=http://localhost:8000/api/v1/auth/twitter/callback

GROQ_API_KEY=

ENCRYPTION_KEY=

CLERK_JWKS_URL=
CLERK_ISSUER=
CLERK_AUDIENCE=
Known Technical Debt / Pending Improvements
Token refresh

Refresh token is stored.

Production-grade automatic refresh still needs hardening.

Potential issue:

Expired access token
→ analytics fail
→ publish fail
Internal user sync

Currently:

Missing internal users are auto-created.

Better long-term:

Create internal users during signup/onboarding.

Deep reply/comment analytics

Current MVP uses:

tweet engagement metrics
profile metrics
AI analysis

Not full reply sentiment scraping.

Expected Working Flow
Login to AdPulse
→ Connect Twitter
→ OAuth authorize
→ account linked
→ open analytics
→ fetch analytics
→ AI analysis
→ generate caption
→ publish tweet
Troubleshooting
Twitter OAuth issues

Check:

redirect URI EXACT match in X Developer Portal
OAuth 2 enabled
app permissions = Read + Write
Supabase issues

Verify:

users
social_accounts

contain expected rows.

Redis issues

Redis stores PKCE OAuth state.

For weird local OAuth behavior:

FLUSHDB

(local development only)

Backend debugging

Run:

uvicorn app.main:app --reload

Watch logs for:

callback failures
DB insert failures
token issues
Twitter API failures
Summary

This implementation provides a working MVP Twitter/X integration with:

secure OAuth login
encrypted token storage
connected account analytics
AI tweet analysis
AI caption generation
tweet publishing

The system is API-based and avoids brittle scraping.
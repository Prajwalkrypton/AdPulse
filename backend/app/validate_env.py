import sys
import asyncio
import os
from pathlib import Path

# Add the current directory to sys.path so we can import app
sys.path.append(str(Path(__file__).resolve().parent.parent))

from app.config import settings
from app.db.redis_client import redis_client
from app.db.supabase_client import get_supabase
from google import genai as google_genai

async def validate():
    print("\n--- AdPulse System Validation ---")
    
    # 1. Check Configuration
    print(f"DEBUG: ENV={settings.env}, MOCK={settings.use_mock_data}")
    
    # 2. Check Supabase
    print("[1/3] Testing Supabase Connectivity...")
    try:
        supabase = get_supabase()
        if supabase:
            res = supabase.table("products").select("count", count="exact").limit(1).execute()
            print(f"SUCCESS: Supabase Connected (Found {res.count} products)")
        else:
            print("ERROR: Supabase Client initialization failed")
    except Exception as e:
        # Encode as ascii to avoid charmap errors on windows print
        msg = str(e).encode('ascii', 'ignore').decode('ascii')
        print(f"ERROR: Supabase Connection failed - {msg}")

    # 3. Check Redis
    print("[2/3] Testing Redis Connectivity...")
    try:
        print(f"DEBUG: Redis URL: {settings.redis_url}")
        await redis_client.connect()
        # pylint: disable=protected-access
        if redis_client._client:
            await redis_client._client.ping()
            print("SUCCESS: Redis Connected and responding")
        else:
            print("ERROR: Redis Client not initialized")
        await redis_client.disconnect()
    except Exception as e:
        msg = str(e).encode('ascii', 'ignore').decode('ascii')
        print(f"ERROR: Redis Connection failed - {msg}")

    # 4. Check AI Models (API Key only)
    print("[3/3] Testing AI API Keys...")
    if settings.gemini_api_key:
        try:
            client = google_genai.Client(api_key=settings.gemini_api_key)
            print("SUCCESS: Gemini API Key present and client initialized")
        except Exception as e:
            msg = str(e).encode('ascii', 'ignore').decode('ascii')
            print(f"ERROR: Gemini API Initialization failed - {msg}")
    else:
        print("WARNING: Gemini API Key missing in .env")

    if settings.groq_api_key:
        print("SUCCESS: Groq API Key present")
    else:
        print("WARNING: Groq API Key missing")

    print("\n--- Validation Complete ---")

if __name__ == "__main__":
    asyncio.run(validate())

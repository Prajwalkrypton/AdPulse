import sys
import asyncio
import os
import json
from pathlib import Path

# Add the current directory to sys.path
sys.path.append(str(Path(__file__).resolve().parent.parent))

from app.config import settings
from app.services.boilerplate_service import boilerplate_service
from app.services.gemini_service import GeminiService
from app.db.supabase_client import get_supabase

async def test_boilerplate_functionality():
    print("\n--- Testing Boilerplate Engine ---")
    try:
        # We'll use a real industry
        print(f"Action: Discovering trends using model: {settings.gemini_model}")
        trends = await boilerplate_service.discover_market_trends("E-commerce", "Skincare")
        
        # Check if it's the fallback data
        if trends.get("market_insight") == "Consumers are currently favoring authenticity over high-gloss production.":
            print("WARNING: Boilerplate returned FALLBACK data. AI call might have failed.")
            return False
        
        print(f"SUCCESS: Real Trends discovered. Insight: {trends['market_insight'][:50]}...")
        return True
    except Exception as e:
        print(f"ERROR: Boilerplate Service failed - {str(e)}")
        return False

async def test_ad_studio_generation():
    print("\n--- Testing Ad Studio (AI Generation) ---")
    try:
        gemini = GeminiService()
        print(f"Action: Generating ad copy using model: {settings.gemini_model}")
        
        # We'll call the master pipeline directly to see the full result
        result = await gemini.generate_full_ad("Aurora Glow Serum", "Organic radiant skin serum")
        
        status = result.get("data", {}).get("status", {})
        copy_status = status.get("ad_copy")
        
        if copy_status == "ai":
            print("SUCCESS: AI Ad Copy generated successfully.")
            return True
        else:
            print(f"WARNING: Ad Copy status is '{copy_status}'. It might be a fallback.")
            return False
    except Exception as e:
        print(f"ERROR: Ad Studio Generation failed - {str(e)}")
        return False

async def main():
    print("=== AdPulse REAL-AI Functional Validation ===\n")
    
    # Run sequentially to see logs clearly
    b_res = await test_boilerplate_functionality()
    a_res = await test_ad_studio_generation()
    s_res = await test_supabase_persistence() # Defined in previous turn, I'll re-add it below
    
    print("\n" + "="*40)
    print("FINAL FUNCTIONAL REPORT")
    print("="*40)
    print(f"Boilerplate Engine (Real AI): {'WORKING' if b_res else 'USING FALLBACK'}")
    print(f"Ad Studio (Real AI):        {'WORKING' if a_res else 'USING FALLBACK'}")
    print(f"Data Persistence:           {'WORKING' if s_res else 'FAILED'}")
    print("="*40)

async def test_supabase_persistence():
    try:
        sb = get_supabase()
        res = sb.table("products").select("*").limit(1).execute()
        return True
    except:
        return False

if __name__ == "__main__":
    asyncio.run(main())

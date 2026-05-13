import asyncio
import os
import sys
from dotenv import load_dotenv

# Load env before importing app
load_dotenv(dotenv_path=".env")

from app.services.gemini_service import GeminiService
from app.services.context_service import context_service

async def test_generation():
    print("🚀 Testing Gemini Generation Pipeline...")
    
    product_name = "Aurora Glow Serum"
    description = "A premium vitamin C serum that hydrates and brightens skin. Made with natural ingredients and designed for daily use."
    
    print("\n--- 1. Testing Dynamic Context ---")
    # Add some dummy knowledge first just for testing (if we can)
    try:
        await context_service.add_knowledge(
            content="Brand Voice Guideline for Aurora: We are sophisticated, minimalist, and confident. Never use too many emojis. Focus on the feeling of radiance and self-care.",
            metadata={"source": "brand_guidelines"}
        )
        print("Added dummy brand knowledge to Vector DB.")
    except Exception as e:
        print(f"Skipping adding knowledge (maybe table doesn't exist): {e}")

    context = await context_service.get_relevant_context(f"{product_name} {description}")
    print(f"\nRetrieved Context:\n{context}")

    print("\n--- 2. Testing generate_full_ad Pipeline ---")
    gemini = GeminiService()
    
    print("Calling generate_full_ad (this will run copy gen, sentiment, image gen for 3 variants, and upload to Supabase)...")
    print("Please wait ~15-30 seconds...")
    
    try:
        pipeline_result = await gemini.generate_full_ad(
            product_name=product_name,
            description=description
        )
        
        print("\n✅ SUCCESS!")
        print("\n--- Results ---")
        
        data = pipeline_result.get("data", {})
        variants = data.get("variants", [])
        
        print(f"Generated {len(variants)} variants.")
        for i, v in enumerate(variants):
            print(f"\nVariant {i+1} ({v.get('tone', 'Unknown Tone')}):")
            print(f"  Headline: {v.get('headline')}")
            print(f"  Body: {v.get('body')}")
            print(f"  Image URL: {v.get('image_url')}")
            
        print("\nPipeline Status:", data.get("status"))
        
    except Exception as e:
        print(f"\n❌ FAILED: {e}")
        import traceback
        traceback.print_exc()

if __name__ == "__main__":
    asyncio.run(test_generation())

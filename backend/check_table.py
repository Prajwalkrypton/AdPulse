import os
from dotenv import load_dotenv

load_dotenv(dotenv_path=".env")

from app.db.supabase_client import supabase

def check_db():
    print("Checking content_chunks table schema...")
    try:
        # Just select 1 row to see the columns
        result = supabase.table("content_chunks").select("*").limit(1).execute()
        print("✅ content_chunks exists! First row:", result.data)
        
        if len(result.data) == 0:
            print("Table is empty. We need to add data.")
            # Let's insert dummy data
            dummy_data = {
                "content": "Brand Voice Guideline for Aurora: We are sophisticated, minimalist, and confident. Never use too many emojis. Focus on the feeling of radiance and self-care.",
                "embedding": [0.01] * 768, # dummy embedding
            }
            # We don't know the exact columns, let's try just content and embedding
            try:
                res2 = supabase.table("content_chunks").insert(dummy_data).execute()
                print("Inserted dummy data!", res2.data)
            except Exception as e2:
                print("Failed to insert dummy data:", e2)

    except Exception as e:
        print("❌ content_chunks query failed:", e)

if __name__ == "__main__":
    check_db()

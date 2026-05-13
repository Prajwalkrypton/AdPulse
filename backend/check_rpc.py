import os
from dotenv import load_dotenv

load_dotenv(dotenv_path=".env")

from app.db.supabase_client import supabase

def check_db():
    print("Checking Supabase schema...")
    
    # Let's try to call match_content_chunks with dummy data
    try:
        dummy_embedding = [0.0] * 768
        result = supabase.rpc("match_content_chunks", {
            "query_embedding": dummy_embedding,
            "match_threshold": 0.1,
            "match_count": 1
        }).execute()
        print("✅ match_content_chunks RPC exists and works! Result:", result.data)
    except Exception as e:
        print("❌ match_content_chunks failed:", e)

if __name__ == "__main__":
    check_db()

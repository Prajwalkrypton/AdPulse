import os
from dotenv import load_dotenv

load_dotenv(dotenv_path=".env")

from app.db.supabase_client import supabase
import httpx

def check_db():
    print("Getting schema...")
    
    # We can query postgres using the REST API /rpc if we have a raw query function
    # Or just use httpx to hit the PostgREST openapi spec
    
    url = f"{os.getenv('SUPABASE_URL')}/rest/v1/"
    headers = {
        "apikey": os.getenv("SUPABASE_SERVICE_ROLE_KEY"),
        "Authorization": f"Bearer {os.getenv('SUPABASE_SERVICE_ROLE_KEY')}"
    }
    
    # Get the openapi spec which contains the schema
    r = httpx.get(f"{url}?apikey={headers['apikey']}")
    spec = r.json()
    
    chunks_def = spec.get("definitions", {}).get("content_chunks", {})
    print("Columns for content_chunks:", chunks_def.get("properties", {}).keys())

if __name__ == "__main__":
    check_db()

import os
from dotenv import load_dotenv

load_dotenv(dotenv_path=".env")

from app.db.supabase_client import supabase
import httpx

def check_db():
    print("Getting schema for generated_ads...")
    
    url = f"{os.getenv('SUPABASE_URL')}/rest/v1/"
    headers = {
        "apikey": os.getenv("SUPABASE_SERVICE_ROLE_KEY"),
        "Authorization": f"Bearer {os.getenv('SUPABASE_SERVICE_ROLE_KEY')}"
    }
    
    r = httpx.get(f"{url}?apikey={headers['apikey']}")
    spec = r.json()
    
    gen_ads_def = spec.get("definitions", {}).get("generated_ads", {})
    print("Columns for generated_ads:", gen_ads_def.get("properties", {}).keys())
    # Check if user_id is required
    required = gen_ads_def.get("required", [])
    print("Required columns:", required)

if __name__ == "__main__":
    check_db()

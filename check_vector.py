import os
import psycopg2
from dotenv import load_dotenv

# Load credentials from .env
load_dotenv(dotenv_path="backend/.env")

DB_URL = os.getenv("DATABASE_URL")

if not DB_URL:
    print("❌ DATABASE_URL not found in .env")
    exit(1)

try:
    # Connect to the database
    conn = psycopg2.connect(DB_URL)
    cur = conn.cursor()

    # 1. Check if the 'vector' extension is installed
    print("Checking for 'vector' extension...")
    cur.execute("SELECT * FROM pg_extension WHERE extname = 'vector';")
    extension = cur.fetchone()

    if extension:
        print(f"✅ 'vector' extension is INSTALLED (Version: {extension[2]})")
    else:
        print("❌ 'vector' extension is NOT installed.")
        print("   Tip: Run 'CREATE EXTENSION IF NOT EXISTS vector;' in your Supabase SQL Editor.")

    # 2. Check if the 'ad_knowledge' table exists
    print("\nChecking for 'ad_knowledge' table...")
    cur.execute("SELECT EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'ad_knowledge');")
    table_exists = cur.fetchone()[0]

    if table_exists:
        print("✅ 'ad_knowledge' table EXISTS.")
    else:
        print("❌ 'ad_knowledge' table DOES NOT exist.")

    cur.close()
    conn.close()

except Exception as e:
    print(f"❌ Error connecting to database: {e}")

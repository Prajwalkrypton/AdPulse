from google import genai as google_genai
import os
from dotenv import load_dotenv
from pathlib import Path

# Load .env
load_dotenv(Path(__file__).resolve().parent.parent / ".env")

api_key = os.getenv("GEMINI_API_KEY")
client = google_genai.Client(api_key=api_key)

try:
    for m in client.models.list():
        if "embedContent" in (m.supported_actions or []):
            print(f"Name: {m.name}, Actions: {m.supported_actions}")
except Exception as e:
    print(f"Error: {e}")

from google import genai
import os

client = genai.Client(api_key=os.getenv("GEMINI_API_KEY"))
models = client.models.list()

imagen_found = False
for m in models:
    if "imagen" in m.name.lower():
        print(f"FOUND: {m.name}")
        imagen_found = True

if not imagen_found:
    print("WARNING: No Imagen models found for your API key.")
    print("Pillow fallback will handle all image generation automatically.")
    print("Pipeline will still work perfectly.")

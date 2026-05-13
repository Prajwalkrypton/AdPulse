import os
from google import genai
from google.genai import types
from dotenv import load_dotenv

load_dotenv(dotenv_path="backend/.env")

api_key = os.getenv("GEMINI_API_KEY")
client = genai.Client(api_key=api_key)

try:
    print("Generating image with imagen-4.0-generate-001...")
    response = client.models.generate_images(
        model="imagen-4.0-generate-001",
        prompt="A futuristic advertising agency dashboard with neon lights",
        config=types.GenerateImagesConfig(
            number_of_images=1,
            output_mime_type="image/png",
        ),
    )
    print(f"Success! Generated {len(response.generated_images)} images.")
    # save first image to verify
    with open("test_image.png", "wb") as f:
        f.write(response.generated_images[0].image.image_bytes)
    print("Saved to test_image.png")
except Exception as e:
    print(f"Error: {e}")

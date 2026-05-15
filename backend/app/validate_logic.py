import sys
import os
from pathlib import Path

# Add the current directory to sys.path so we can import app
sys.path.append(str(Path(__file__).resolve().parent.parent))

from app.services.gemini_service import extract_json

def run_test(name, func, *args):
    try:
        func(*args)
        print(f"PASS: {name}")
        return True
    except AssertionError as e:
        print(f"FAIL: {name} - {str(e)}")
        return False
    except Exception as e:
        print(f"ERROR: {name} - {str(e)}")
        return False

def test_extract_json_object():
    input_text = "```json\n{\"headline\": \"test\"}\n```"
    result = extract_json(input_text)
    assert "{\"headline\": \"test\"}" in result

def test_extract_json_array():
    input_text = "[{\"score\": 10}]"
    result = extract_json(input_text)
    assert "[{\"score\": 10}]" in result

def validate_schemas():
    """Validates that Pydantic models are correctly defined."""
    from app.models.ads import AdGenerateRequest
    from uuid import uuid4
    try:
        # Test instantiation
        req = AdGenerateRequest(
            product_id=uuid4(),
            platforms=["instagram"],
            tone="professional"
        )
        print("PASS: Schema Validation (AdGenerateRequest)")
    except Exception as e:
        print(f"FAIL: Schema Validation - {str(e)}")

def main():
    print("\n=== AdPulse Proper Validation Suite ===\n")
    
    results = []
    results.append(run_test("JSON Extraction (Object)", test_extract_json_object))
    results.append(run_test("JSON Extraction (Array)", test_extract_json_array))
    
    print("\n--- Schema Checks ---")
    validate_schemas()
    
    print("\n=== Validation Complete ===")
    if all(results):
        print("STATUS: SYSTEM LOGIC VERIFIED")
    else:
        print("STATUS: VERIFICATION FAILED")

if __name__ == "__main__":
    main()

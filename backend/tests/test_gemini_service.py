import pytest
from app.services.gemini_service import extract_json

def test_extract_json_object():
    """Test that the helper correctly extracts a JSON object from markdown-fenced text."""
    input_text = "Here is the result:\n```json\n{\"headline\": \"test\"}\n```\nHope it helps!"
    result = extract_json(input_text)
    assert result == "{\"headline\": \"test\"}"

def test_extract_json_array():
    """Test that the helper correctly extracts a JSON array."""
    input_text = "Analysis complete: [{\"score\": 10}, {\"score\": 20}]"
    result = extract_json(input_text)
    assert result == "[{\"score\": 10}, {\"score\": 20}]"

def test_extract_json_no_fences():
    """Test that it handles raw JSON without fences."""
    input_text = "{\"headline\": \"no fences\"}"
    result = extract_json(input_text)
    assert result == "{\"headline\": \"no fences\"}"

def test_extract_json_malformed():
    """Test that it returns original text if no JSON pattern found."""
    input_text = "This is just plain text with no brackets."
    result = extract_json(input_text)
    assert result == input_text

from pydantic_settings import BaseSettings, SettingsConfigDict
from typing import List
import json

from dotenv import load_dotenv
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")



class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=BASE_DIR / ".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    # App
    env: str = "development"
    debug: bool = True
    api_service_key: str = ""
    use_mock_data: bool = True

    # CORS — stored as JSON string in .env, parsed here
    cors_origins_raw: str = '["http://localhost:5173"]'

    @property
    def cors_origins(self) -> List[str]:
        try:
            return json.loads(self.cors_origins_raw)
        except Exception:
            return ["http://localhost:5173"]

    # Database
    database_url: str = ""
    supabase_url: str = ""
    supabase_anon_key: str = ""
    supabase_service_role_key: str = ""

    # Redis
    redis_url: str = "redis://localhost:6379/0"

    # Kafka
    kafka_bootstrap_servers: str = "localhost:9092"
    kafka_enabled: bool = True
    kafka_health_timeout_seconds: float = 2.0

    # Airflow
    airflow_base_url: str = "http://localhost:8080"
    airflow_health_timeout_seconds: float = 2.0

    # AI/ML
    gemini_api_key: str = ""
    groq_api_key: str = ""
    groq_model: str = "llama-3.3-70b-versatile"
    gemini_model: str = "gemini-2.5-flash"
    anthropic_api_key: str = ""

    # Social APIs — Twitter/X
    twitter_bearer_token: str = ""
    twitter_api_key: str = ""
    twitter_api_secret: str = ""
    twitter_access_token: str = ""
    twitter_access_token_secret: str = ""
    twitter_client_id: str = ""
    twitter_client_secret: str = ""
    # Redirect URI for OAuth callback (configurable)
    twitter_redirect_uri: str = "http://localhost:8000/api/v1/auth/twitter/callback"

    # Social APIs — Facebook / Instagram
    facebook_app_id: str = ""
    facebook_app_secret: str = ""
    instagram_app_id: str = ""
    instagram_app_secret: str = ""

    # HubSpot
    hubspot_api_key: str = ""
    hubspot_client_id: str = ""
    hubspot_client_secret: str = ""
    hubspot_redirect_uri: str = "http://localhost:8000/api/v1/auth/hubspot/callback"

    # Brevo (email)
    brevo_api_key: str = ""
    brevo_sender_email: str = "noreply@adpulse.ai"
    brevo_sender_name: str = "AdPulse"

    # PostHog (analytics)
    posthog_api_key: str = ""
    posthog_host: str = "https://app.posthog.com"

    # Meta / Instagram
    meta_access_token: str = ""
    meta_ad_account_id: str = ""

    # App public URL (for shareable links)
    app_public_url: str = "http://localhost:5173"

    # Razorpay
    razorpay_key_id: str = ""
    razorpay_key_secret: str = ""
    razorpay_webhook_secret: str = ""
    razorpay_plan_pro_monthly: str = ""

    # Clerk
    clerk_secret_key: str = ""
    clerk_jwt_public_key: str = ""
    clerk_jwks_url: str = "https://api.clerk.com/v1/jwks"
    clerk_issuer: str = ""
    clerk_audience: str = ""
    clerk_jwt_leeway_seconds: int = 10

    # Encryption
    encryption_key: str = ""

    # MinIO Object Storage
    minio_endpoint: str = ""          # e.g. "localhost:9000"
    minio_access_key: str = ""
    minio_secret_key: str = ""
    minio_secure: bool = False
    minio_bucket: str = "adpulse"
print("ENV PATH:", BASE_DIR / ".env")
print("ENV EXISTS:", (BASE_DIR / ".env").exists())

settings = Settings()

print("Gemini loaded:", bool(settings.gemini_api_key))
print("Groq loaded:", bool(settings.groq_api_key))
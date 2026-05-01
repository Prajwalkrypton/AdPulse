from supabase import create_client, Client
from app.config import settings


def get_supabase() -> Client | None:
    """Return a Supabase client using the service role key (bypasses RLS)."""
    if settings.use_mock_data or not settings.supabase_url or not settings.supabase_service_role_key:
        return None
    return create_client(settings.supabase_url, settings.supabase_service_role_key)


# Module-level singleton for use in services
supabase: Client | None = get_supabase()

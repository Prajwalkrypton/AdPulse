from supabase import create_client, Client
from app.config import settings


def get_supabase() -> Client | None:
    """Return a Supabase REST client using the service role key (bypasses RLS).
    Always connects when credentials are present, regardless of mock mode.
    Mock mode only controls whether routers return hardcoded data or query Supabase.
    """
    if not settings.supabase_url or not settings.supabase_service_role_key:
        return None
    return create_client(settings.supabase_url, settings.supabase_service_role_key)


# Module-level singleton — available in all routers
supabase: Client | None = get_supabase()

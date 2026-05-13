"""Helpers for resolving Clerk IDs and internal UUIDs."""

from uuid import UUID

from app.db.supabase_client import supabase


def _create_internal_user(clerk_id: str) -> str:
    if supabase is None:
        raise ValueError("Supabase is not configured")

    payload = {
        "clerk_id": clerk_id,
        "email": f"{clerk_id}@users.local",
        "full_name": "AdPulse User",
        "onboarding_completed": False,
    }

    try:
        created = supabase.table("users").insert(payload).execute()
        rows = created.data or []
        if rows:
            return str(rows[0]["id"])
    except Exception:
        pass

    result = (
        supabase.table("users")
        .select("id")
        .eq("clerk_id", clerk_id)
        .limit(1)
        .execute()
    )
    rows = result.data or []
    if rows:
        return str(rows[0]["id"])

    raise ValueError(f"Failed to create internal user for Clerk id: {clerk_id}")


def resolve_internal_user_id(clerk_or_uuid: str) -> str:
    """Return the internal UUID for a Clerk ID, or a UUID as-is."""

    value = str(clerk_or_uuid)

    try:
        return str(UUID(value))
    except ValueError:
        pass

    if supabase is None:
        raise ValueError("Supabase is not configured")

    result = (
        supabase.table("users")
        .select("id")
        .eq("clerk_id", value)
        .limit(1)
        .execute()
    )
    rows = result.data or []
    if rows:
        return str(rows[0]["id"])

    return _create_internal_user(value)
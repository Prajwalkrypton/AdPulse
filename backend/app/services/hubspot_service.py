"""HubSpot CRM integration service."""

import hubspot
import structlog
from hubspot.crm.contacts import ApiException, SimplePublicObjectInput

from app.config import settings
from app.db.supabase_client import supabase

logger = structlog.get_logger()


class HubSpotService:
    def __init__(self):
        self.client = hubspot.Client.create(access_token=settings.hubspot_api_key)

    async def sync_contacts(self, store_id: str) -> dict:
        """Push all leads for a store to HubSpot as contacts."""
        if supabase is None:
            return {"synced": 0, "failed": 0}
        leads_result = (
            supabase.table("leads")
            .select("*")
            .eq("store_id", store_id)
            .is_("hubspot_contact_id", None)
            .execute()
        )
        leads = leads_result.data or []
        synced = 0
        failed = 0

        for lead in leads:
            try:
                contact_id = await self.create_contact(lead)
                supabase.table("leads").update({"hubspot_contact_id": contact_id}).eq(
                    "id", lead["id"]
                ).execute()
                synced += 1
            except Exception as e:
                logger.error(
                    "HubSpot contact sync failed", lead_id=lead["id"], error=str(e)
                )
                failed += 1

        logger.info(
            "HubSpot sync complete", store_id=store_id, synced=synced, failed=failed
        )
        return {"synced": synced, "failed": failed}

    async def create_contact(self, lead_data: dict) -> str:
        """Create a single contact in HubSpot. Returns HubSpot contact ID."""
        properties = {
            "email": lead_data.get("email", ""),
            "firstname": (lead_data.get("name") or "").split(" ")[0],
            "lastname": " ".join((lead_data.get("name") or "").split(" ")[1:]),
            "phone": lead_data.get("phone", ""),
            "adpulse_lead_score": str(lead_data.get("lead_score", 0)),
            "adpulse_source_platform": lead_data.get("source_platform", ""),
        }
        try:
            response = self.client.crm.contacts.basic_api.create(
                simple_public_object_input_for_create=SimplePublicObjectInput(
                    properties=properties
                )
            )
            return response.id  # type: ignore[union-attr]
        except ApiException as e:
            logger.error("HubSpot API error", error=str(e))
            raise

    async def update_deal_stage(self, deal_id: str, stage: str) -> bool:
        """Update a HubSpot deal stage."""
        try:
            self.client.crm.deals.basic_api.update(
                deal_id=deal_id,
                simple_public_object_input=SimplePublicObjectInput(
                    properties={"dealstage": stage}
                ),
            )
            return True
        except ApiException as e:
            logger.error("HubSpot deal update failed", deal_id=deal_id, error=str(e))
            return False

    async def fetch_pipeline(self, store_id: str) -> list:
        """Fetch HubSpot contacts that match AdPulse leads for this store."""
        if supabase is None:
            return []
        leads_result = (
            supabase.table("leads")
            .select("hubspot_contact_id")
            .eq("store_id", store_id)
            .not_.is_("hubspot_contact_id", None)
            .execute()
        )
        contact_ids = [lead["hubspot_contact_id"] for lead in (leads_result.data or [])]

        contacts = []
        for cid in contact_ids[:100]:  # HubSpot rate limit safety
            try:
                contact = self.client.crm.contacts.basic_api.get_by_id(cid)
                contacts.append({"id": cid, "properties": contact.properties})  # type: ignore[union-attr]
            except ApiException:
                continue

        return contacts

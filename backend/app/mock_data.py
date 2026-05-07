"""Mock data used for local development before external services are connected."""

from datetime import datetime, timezone

DUMMY_STORE_ID = "00000000-0000-0000-0000-000000000000"

CAMPAIGNS = [
    {"id": "c1", "name": "Summer Collection Launch", "status": "Active", "platforms": ["instagram", "facebook"], "budget": 50000, "spent": 32400, "ctr": 4.2, "roas": 3.8, "reach": 124300},
    {"id": "c2", "name": "Flash Sale Weekend", "status": "Active", "platforms": ["instagram", "facebook", "x"], "budget": 25000, "spent": 18900, "ctr": 5.1, "roas": 4.6, "reach": 89200},
    {"id": "c3", "name": "Brand Awareness Q3", "status": "Scheduled", "platforms": ["facebook", "x"], "budget": 75000, "spent": 0, "ctr": 0, "roas": 0, "reach": 0},
    {"id": "c4", "name": "Product Launch - Aurora", "status": "Active", "platforms": ["instagram"], "budget": 40000, "spent": 27200, "ctr": 3.9, "roas": 3.2, "reach": 67500},
    {"id": "c5", "name": "Holiday Teaser", "status": "Draft", "platforms": ["instagram", "x"], "budget": 30000, "spent": 0, "ctr": 0, "roas": 0, "reach": 0},
    {"id": "c6", "name": "Customer Win-back", "status": "Completed", "platforms": ["facebook"], "budget": 20000, "spent": 19800, "ctr": 2.8, "roas": 2.4, "reach": 54100},
]

PRODUCTS = [
    {
        "id": "11111111-1111-1111-1111-111111111111",
        "store_id": DUMMY_STORE_ID,
        "title": "Aurora Glow Serum",
        "name": "Aurora Glow Serum",
        "sku": "AGS-001",
        "price": 1299,
        "inventory_count": 124,
        "stock": 124,
        "category": "Skincare",
        "is_active": True,
        "tone": "emerald",
    },
    {
        "id": "22222222-2222-2222-2222-222222222222",
        "store_id": DUMMY_STORE_ID,
        "title": "Aurora Sleep Tea",
        "name": "Aurora Sleep Tea",
        "sku": "AST-014",
        "price": 449,
        "inventory_count": 312,
        "stock": 312,
        "category": "Wellness",
        "is_active": True,
        "tone": "amber",
    },
    {
        "id": "33333333-3333-3333-3333-333333333333",
        "store_id": DUMMY_STORE_ID,
        "title": "Aurora Linen Set",
        "name": "Aurora Linen Set",
        "sku": "ALS-022",
        "price": 4899,
        "inventory_count": 38,
        "stock": 38,
        "category": "Apparel",
        "is_active": True,
        "tone": "rose",
    },
    {
        "id": "44444444-4444-4444-4444-444444444444",
        "store_id": DUMMY_STORE_ID,
        "title": "Aurora Diffuser",
        "name": "Aurora Diffuser",
        "sku": "ADI-033",
        "price": 2199,
        "inventory_count": 76,
        "stock": 76,
        "category": "Home",
        "is_active": True,
        "tone": "emerald",
    },
]

LEADS = [
    {"id": "l1", "name": "Aarav Patel", "email": "aarav@techgrid.io", "source": "Summer Collection", "score": 92, "stage": "New", "lifecycle_stage": "New"},
    {"id": "l2", "name": "Maya Chen", "email": "maya@greenleaf.co", "source": "Flash Sale", "score": 78, "stage": "New", "lifecycle_stage": "New"},
    {"id": "l3", "name": "Diego Ruiz", "email": "diego@urbanbrew.com", "source": "Brand Q3", "score": 85, "stage": "Contacted", "lifecycle_stage": "Contacted"},
    {"id": "l4", "name": "Priya Iyer", "email": "priya@skypetal.in", "source": "Aurora Launch", "score": 88, "stage": "Qualified", "lifecycle_stage": "Qualified"},
    {"id": "l5", "name": "Liam O'Brien", "email": "liam@dataforge.dev", "source": "Summer Collection", "score": 95, "stage": "Qualified", "lifecycle_stage": "Qualified"},
]

PERFORMANCE = [
    {"date": "Apr 01", "impressions": 12400, "clicks": 520, "conversions": 48},
    {"date": "Apr 04", "impressions": 14800, "clicks": 612, "conversions": 56},
    {"date": "Apr 07", "impressions": 13200, "clicks": 588, "conversions": 51},
    {"date": "Apr 10", "impressions": 16900, "clicks": 742, "conversions": 68},
    {"date": "Apr 13", "impressions": 18200, "clicks": 821, "conversions": 74},
    {"date": "Apr 16", "impressions": 17400, "clicks": 798, "conversions": 71},
    {"date": "Apr 19", "impressions": 21200, "clicks": 980, "conversions": 92},
    {"date": "Apr 22", "impressions": 23800, "clicks": 1102, "conversions": 108},
    {"date": "Apr 25", "impressions": 22100, "clicks": 1045, "conversions": 99},
    {"date": "Apr 28", "impressions": 26400, "clicks": 1280, "conversions": 124},
    {"date": "May 01", "impressions": 28900, "clicks": 1402, "conversions": 138},
]

PLATFORMS = [
    {"name": "Instagram", "impressions": 124000, "clicks": 5840, "conversions": 512},
    {"name": "Facebook", "impressions": 98000, "clicks": 4210, "conversions": 398},
    {"name": "X", "impressions": 42000, "clicks": 1890, "conversions": 142},
]

AUDIENCE = [
    {"name": "18-24", "value": 28},
    {"name": "25-34", "value": 38},
    {"name": "35-44", "value": 21},
    {"name": "45-54", "value": 9},
    {"name": "55+", "value": 4},
]

RECOMMENDATIONS = [
    {"id": "r1", "text": "Promote 'Summer Collection' on Instagram - predicted 4.2% CTR", "tag": "Targeting"},
    {"id": "r2", "text": "Best posting time: Tuesday 6PM IST for your audience segment", "tag": "Timing"},
    {"id": "r3", "text": "Increase budget on Variant B - outperforming by 35%", "tag": "Budget"},
]

PIPELINE_HEALTH = [
    {"name": "Data Sync", "status": "healthy", "detail": "Last sync 2m ago", "metric": "100%"},
    {"name": "Kafka Events", "status": "healthy", "detail": "Single local broker, 6 topics, 3 partitions on high-volume topics", "metric": "1 broker"},
    {"name": "Model Training", "status": "warning", "detail": "Drift detected - retrain due", "metric": "87%"},
    {"name": "Active Jobs", "status": "healthy", "detail": "4 running, 0 failed", "metric": "4"},
]

PIPELINE_EVENTS = [
    {"id": "e1", "type": "ingest", "message": "Catalog sync completed (1,248 items)", "status": "success", "time": "2m ago"},
    {"id": "e2", "type": "kafka", "message": "campaign.events produced for dashboard refresh", "status": "success", "time": "3m ago"},
    {"id": "e3", "type": "model", "message": "CTR model evaluation finished", "status": "success", "time": "12m ago"},
    {"id": "e4", "type": "model", "message": "Drift threshold exceeded on segment 25-34", "status": "warning", "time": "34m ago"},
]


def paginated(items: list[dict], page: int = 1, page_size: int = 20) -> dict:
    start = (page - 1) * page_size
    end = start + page_size
    return {
        "items": items[start:end],
        "total": len(items),
        "page": page,
        "page_size": page_size,
        "has_next": len(items) > end,
    }


def analytics_payload() -> dict:
    total_spend = sum(c["spent"] for c in CAMPAIGNS)
    total_reach = sum(c["reach"] for c in CAMPAIGNS)
    active_campaigns = len([c for c in CAMPAIGNS if c["status"] == "Active"])
    avg_ctr = round(sum(c["ctr"] for c in CAMPAIGNS) / len(CAMPAIGNS), 2)
    return {
        "kpis": {
            "total_campaigns": len(CAMPAIGNS),
            "active_campaigns": active_campaigns,
            "total_reach": total_reach,
            "average_ctr": avg_ctr,
            "total_spend": total_spend,
            "revenue_impact": round(total_spend * 3.2, 2),
            "reach_change_pct": 12.5,
            "ctr_change_pct": -2.1,
        },
        "performance": PERFORMANCE,
        "platforms": PLATFORMS,
        "audience": AUDIENCE,
        "period_start": "2026-04-01",
        "period_end": "2026-05-01",
    }


def kafka_health_payload(bootstrap_servers: str) -> dict:
    return {
        "enabled": True,
        "connected": True,
        "bootstrap_servers": bootstrap_servers,
        "instance_mode": "single-broker local development",
        "topics": ["engagement.raw", "engagement.processed", "campaign.events", "model.triggers", "ad.generation", "crm.sync"],
        "checked_at": datetime.now(timezone.utc).isoformat(),
    }

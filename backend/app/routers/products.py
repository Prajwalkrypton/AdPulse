"""Product catalog CRUD and CSV import."""

import csv
import io
from typing import Optional
from uuid import uuid4
from uuid import UUID

from fastapi import APIRouter, File, HTTPException, Query, UploadFile

from app.config import settings
from app.db.supabase_client import supabase
from app.mock_data import PRODUCTS, paginated
from app.models.products import ProductCreate, ProductUpdate

router = APIRouter(prefix="/products", tags=["Products"])


@router.post("", response_model=dict)
async def create_product(payload: ProductCreate):
    data = payload.model_dump(mode="json", exclude_none=True)
    if settings.use_mock_data:
        new_id = str(uuid4())
        record = {
            "id": new_id,
            **data,
            "is_active": True,
        }
        PRODUCTS.append(record)
        return record
    assert supabase is not None
    result = supabase.table("products").insert(data).execute()
    if not result.data:
        raise HTTPException(status_code=500, detail="Failed to create product")
    return result.data[0]


@router.get("")
async def list_products(
    store_id: UUID,
    category: Optional[str] = Query(None),
    is_active: Optional[bool] = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
):
    if settings.use_mock_data:
        items = [p for p in PRODUCTS if p.get("store_id") == str(store_id)]
        if category:
            items = [p for p in items if p["category"] == category]
        if is_active is not None:
            items = [p for p in items if p["is_active"] is is_active]
        return paginated(items, page, page_size)

    assert supabase is not None
    offset = (page - 1) * page_size
    query = (
        supabase.table("products")
        .select("*", count="exact")  # type: ignore[call-overload]
        .eq("store_id", str(store_id))
        .order("created_at", desc=True)
        .range(offset, offset + page_size - 1)
    )
    if category:
        query = query.eq("category", category)
    if is_active is not None:
        query = query.eq("is_active", is_active)

    result = query.execute()
    return {
        "items": result.data,
        "total": result.count or 0,
        "page": page,
        "page_size": page_size,
    }


@router.get("/{product_id}")
async def get_product(product_id: UUID):
    if settings.use_mock_data:
        match = next((p for p in PRODUCTS if p["id"] == str(product_id)), None)
        if not match:
            raise HTTPException(status_code=404, detail="Product not found")
        return match

    assert supabase is not None
    result = (
        supabase.table("products")
        .select("*")
        .eq("id", str(product_id))
        .single()
        .execute()
    )
    if not result.data:
        raise HTTPException(status_code=404, detail="Product not found")
    return result.data


@router.put("/{product_id}")
async def update_product(product_id: UUID, payload: ProductUpdate):
    data = payload.model_dump(mode="json", exclude_none=True)
    if not data:
        raise HTTPException(status_code=400, detail="No fields to update")
    if settings.use_mock_data:
        return {"id": str(product_id), **data}

    assert supabase is not None
    result = supabase.table("products").update(data).eq("id", str(product_id)).execute()
    if not result.data:
        raise HTTPException(status_code=404, detail="Product not found")
    return result.data[0]


@router.delete("/{product_id}")
async def delete_product(product_id: UUID):
    if settings.use_mock_data:
        return {"success": True}

    assert supabase is not None
    supabase.table("products").update({"is_active": False}).eq(
        "id", str(product_id)
    ).execute()
    return {"success": True}


@router.post("/import-csv")
async def import_products_csv(store_id: UUID, file: UploadFile = File(...)):
    """
    Import products from a CSV file.
    Expected columns: title, description, category, price, sku, inventory_count
    """
    if not file.filename or not file.filename.endswith(".csv"):
        raise HTTPException(status_code=400, detail="File must be a CSV")

    content = await file.read()
    reader = csv.DictReader(io.StringIO(content.decode("utf-8")))

    products = []
    for row in reader:
        products.append(
            {
                "store_id": str(store_id),
                "title": row.get("title", "").strip(),
                "description": row.get("description", "").strip() or None,
                "category": row.get("category", "").strip() or None,
                "price": float(row["price"]) if row.get("price") else None,
                "sku": row.get("sku", "").strip() or None,
                "inventory_count": int(row.get("inventory_count", 0) or 0),
            }
        )

    if not products:
        raise HTTPException(status_code=400, detail="CSV is empty or has no valid rows")

    if settings.use_mock_data:
        return {"success": True, "imported": len(products)}

    assert supabase is not None
    result = supabase.table("products").insert(products).execute()
    return {"success": True, "imported": len(result.data or [])}

from pydantic import BaseModel, Field
from typing import Optional
from datetime import datetime
from uuid import UUID


class ProductCreate(BaseModel):
    store_id: UUID
    sku: Optional[str] = None
    title: str = Field(min_length=1, max_length=500)
    description: Optional[str] = None
    category: Optional[str] = None
    price: Optional[float] = None
    inventory_count: int = 0
    image_urls: Optional[list[str]] = []
    tags: Optional[list[str]] = []


class ProductUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    category: Optional[str] = None
    price: Optional[float] = None
    inventory_count: Optional[int] = None
    image_urls: Optional[list[str]] = None
    tags: Optional[list[str]] = None
    is_active: Optional[bool] = None


class ProductResponse(BaseModel):
    id: UUID
    store_id: UUID
    sku: Optional[str]
    title: str
    description: Optional[str]
    category: Optional[str]
    price: Optional[float]
    inventory_count: int
    image_urls: list[str]
    tags: list[str]
    is_active: bool
    created_at: datetime
    updated_at: datetime

from datetime import datetime
from decimal import Decimal
from typing import Optional, List
from pydantic import BaseModel, ConfigDict, Field

class ShopSettingsIn(BaseModel):
    shop_name: str = "Fish Market"
    logo_url: Optional[str] = None
    address: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[str] = None
    header_text: Optional[str] = None
    footer_text: Optional[str] = None

class ShopSettingsOut(ShopSettingsIn):
    id: int
    model_config = ConfigDict(from_attributes=True)

class FishIn(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    price_per_kg: Decimal = Field(ge=0)

class FishOut(FishIn):
    id: int
    active: int
    model_config = ConfigDict(from_attributes=True)

class InvoiceItemIn(BaseModel):
    fish_id: Optional[int] = None
    fish_name: str
    weight: Decimal = Field(gt=0)
    weight_unit: str
    price_per_kg: Decimal = Field(ge=0)

class InvoiceIn(BaseModel):
    customer_name: Optional[str] = None
    discount: Decimal = Field(default=0, ge=0)
    note: Optional[str] = None
    items: List[InvoiceItemIn] = Field(min_length=1)

class InvoiceItemOut(BaseModel):
    id: int
    fish_id: Optional[int]
    fish_name: str
    weight: Decimal
    weight_unit: str
    weight_kg: Decimal
    price_per_kg: Decimal
    total: Decimal
    model_config = ConfigDict(from_attributes=True)

class InvoiceOut(BaseModel):
    id: int
    invoice_number: str
    customer_name: Optional[str]
    invoice_date: datetime
    subtotal: Decimal
    discount: Decimal
    total: Decimal
    note: Optional[str]
    items: List[InvoiceItemOut]
    model_config = ConfigDict(from_attributes=True)

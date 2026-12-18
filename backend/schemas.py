"""Request and response shapes (what the frontend sends and receives)."""

from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

Role = Literal["admin", "analyst", "manager"]


class LoginRequest(BaseModel):
    username: str = Field(min_length=1, max_length=50)
    password: str = Field(min_length=1, max_length=200)


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    user_id: int
    username: str
    full_name: str
    role: Role
    is_active: bool
    created_at: datetime | None = None


class LoginResponse(BaseModel):
    access_token: str
    token_type: Literal["bearer"] = "bearer"
    user: UserOut


class UserCreate(BaseModel):
    username: str = Field(min_length=3, max_length=50, pattern=r"^[A-Za-z0-9._-]+$")
    full_name: str = Field(min_length=1, max_length=100)
    role: Role
    password: str = Field(min_length=8, max_length=200)


class UserUpdate(BaseModel):
    full_name: str | None = Field(default=None, min_length=1, max_length=100)
    role: Role | None = None
    is_active: bool | None = None


class LoadOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    load_id: int
    file_name: str
    started_at: datetime | None
    finished_at: datetime | None
    status: str
    rows_read: int
    rows_loaded: int
    rows_rejected: int
    # First and last sale date among the rows this load put in fact_sales (None if none).
    sales_from: date | None = None
    sales_to: date | None = None


class ErrorRowOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    error_id: int
    source_line: int
    error_type: str
    error_message: str
    raw_data: str


class StoreOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    store_key: int
    store_code: str
    store_name: str
    city: str | None
    region: str | None
    is_active: bool


class ProductOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    product_key: int
    product_code: str
    product_name: str
    category: str
    brand: str | None
    is_active: bool


class KpiSummary(BaseModel):
    revenue: float
    gross_margin: float
    margin_pct: float | None
    quantity: int
    transactions: int
    average_basket: float | None
    units_per_transaction: float | None
    return_rate: float | None


class KpiDefinition(BaseModel):
    key: str
    name: str
    formula: str

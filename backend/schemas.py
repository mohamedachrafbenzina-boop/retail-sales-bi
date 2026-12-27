"""Request and response shapes (what the frontend sends and receives)."""

from datetime import date, datetime
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, computed_field, field_validator

from etl.pipeline import parse_raw_data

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

    @field_validator("full_name")
    @classmethod
    def name_not_blank(cls, value: str | None) -> str | None:
        if value is not None and not value.strip():
            raise ValueError("Enter the person's full name.")
        return value.strip() if value is not None else None


class PasswordReset(BaseModel):
    password: str = Field(min_length=8, max_length=200)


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
    load_id: int
    source_line: int
    error_type: str
    error_message: str
    raw_data: str

    @computed_field
    @property
    def fields(self) -> dict[str, str] | None:
        """The original row split back into its columns, to pre-fill the correction form."""
        return parse_raw_data(self.raw_data)


class RowCorrection(BaseModel):
    # Column name -> corrected text value; the same columns as a sales file.
    values: dict[str, str]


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


def _text(max_length: int, pattern: str | None = None):
    """Required text: spaces around it are removed, and it can't be empty."""
    return Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=max_length,
                                            pattern=pattern)]


def _optional_text(max_length: int):
    """Text that may be left empty."""
    return Annotated[str, StringConstraints(strip_whitespace=True, max_length=max_length)]


CODE = r"^[A-Za-z0-9._-]+$"


class StoreCreate(BaseModel):
    store_code: _text(20, CODE)
    store_name: _text(100)
    city: _optional_text(100) = ""
    region: _optional_text(100) = ""


class StoreUpdate(BaseModel):
    store_name: _text(100) | None = None
    city: _optional_text(100) | None = None
    region: _optional_text(100) | None = None
    is_active: bool | None = None


class ProductCreate(BaseModel):
    product_code: _text(30, CODE)
    product_name: _text(150)
    category: _text(100)
    brand: _optional_text(100) = ""


class ProductUpdate(BaseModel):
    product_name: _text(150) | None = None
    category: _text(100) | None = None
    brand: _optional_text(100) | None = None
    is_active: bool | None = None


SourceType = Literal["csv_folder", "excel_folder"]


class SourceOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    source_id: int
    name: str
    source_type: SourceType
    path: str
    is_active: bool
    updated_at: datetime | None


class SourceCreate(BaseModel):
    name: _text(100)
    source_type: SourceType
    path: _text(500)


class SourceUpdate(BaseModel):
    name: _text(100) | None = None
    source_type: SourceType | None = None
    path: _text(500) | None = None
    is_active: bool | None = None


class SourceFileOut(BaseModel):
    file_name: str
    size: int  # bytes
    state: Literal["new", "loaded", "failed"]


class SourceImport(BaseModel):
    file_name: str = Field(min_length=1, max_length=255)


class DashboardPublish(BaseModel):
    """R8: the filters of the dashboard to share. Empty = no filter."""

    name: _text(100)
    date_from: date | None = None
    date_to: date | None = None
    store: str | None = Field(default=None, max_length=20)  # store code
    category: str | None = Field(default=None, max_length=100)
    compare_with: Literal["previous", "year"] = "previous"


class DashboardOut(DashboardPublish):
    dashboard_id: int
    store_name: str | None
    published_by: str
    published_at: datetime


class KpiSummary(BaseModel):
    revenue: float
    gross_margin: float
    margin_pct: float | None
    quantity: int
    transactions: int
    average_basket: float | None
    units_per_transaction: float | None
    return_rate: float | None


class TrendMonth(BaseModel):
    month: date  # first day of the month
    revenue: float
    gross_margin: float
    transactions: int
    partial: bool  # the data or the filter covers only part of this month


class TrendDay(BaseModel):
    day: date
    revenue: float
    gross_margin: float
    transactions: int


class StoreSales(BaseModel):
    store_code: str
    store_name: str
    city: str | None
    revenue: float
    gross_margin: float
    margin_pct: float | None
    transactions: int
    average_basket: float | None


class ProductSales(BaseModel):
    product_code: str
    product_name: str
    category: str
    revenue: float
    margin_pct: float | None
    quantity: int


class ProductRanking(BaseModel):
    best: list[ProductSales]
    worst: list[ProductSales]  # lowest revenue first


class KpiComparison(BaseModel):
    date_from: date
    date_to: date
    previous_from: date
    previous_to: date
    comparable: bool  # False: the earlier period starts before the first sale we have
    current: KpiSummary
    previous: KpiSummary
    change: dict[str, float | None]  # KPI -> 0.12 for +12% (points for margin_pct, return_rate)


class KpiDefinition(BaseModel):
    key: str
    name: str
    formula: str
    unit: str
    description: str  # what it tells the reader, in plain words


class AuditEntryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    audit_id: int
    occurred_at: datetime
    user_id: int | None
    username: str
    action_type: str
    detail: str


class AuditPage(BaseModel):
    total: int
    items: list[AuditEntryOut]

"""Star schema (fact_sales + dimensions), app users, ETL support tables, published dashboards, audit log.

See docs/data-model.md for the KPI formulas built on these tables.
"""

from datetime import date, datetime, time
from decimal import Decimal

from sqlalchemy import (
    CheckConstraint,
    Date,
    DateTime,
    ForeignKey,
    Index,
    Numeric,
    String,
    Text,
    Time,
    func,
)
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column

ROLES = ("admin", "analyst", "manager")
LOAD_STATUSES = ("running", "success", "partial", "failed")

Money = Numeric(12, 2)


class Base(DeclarativeBase):
    pass


# ---------------------------------------------------------------- app users


class AppUser(Base):
    __tablename__ = "app_user"
    __table_args__ = (CheckConstraint(f"role IN {ROLES}", name="ck_app_user_role"),)

    user_id: Mapped[int] = mapped_column(primary_key=True)
    username: Mapped[str] = mapped_column(String(50), unique=True)
    password_hash: Mapped[str] = mapped_column(String(100))
    full_name: Mapped[str] = mapped_column(String(100))
    role: Mapped[str] = mapped_column(String(20))
    is_active: Mapped[bool] = mapped_column(default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())


# --------------------------------------------------------------- dimensions


class DimDate(Base):
    __tablename__ = "dim_date"

    date_key: Mapped[int] = mapped_column(primary_key=True, autoincrement=False)  # YYYYMMDD
    full_date: Mapped[date] = mapped_column(Date, unique=True)
    year: Mapped[int]
    quarter: Mapped[int]
    month: Mapped[int]
    month_name: Mapped[str] = mapped_column(String(15))
    day: Mapped[int]
    day_of_week: Mapped[int]  # 1 = Monday ... 7 = Sunday
    day_name: Mapped[str] = mapped_column(String(15))
    is_weekend: Mapped[bool]


class DimStore(Base):
    __tablename__ = "dim_store"

    store_key: Mapped[int] = mapped_column(primary_key=True)
    store_code: Mapped[str] = mapped_column(String(20), unique=True)
    store_name: Mapped[str] = mapped_column(String(100))
    city: Mapped[str | None] = mapped_column(String(100))
    region: Mapped[str | None] = mapped_column(String(100))
    is_active: Mapped[bool] = mapped_column(default=True)


class DimProduct(Base):
    __tablename__ = "dim_product"

    product_key: Mapped[int] = mapped_column(primary_key=True)
    product_code: Mapped[str] = mapped_column(String(30), unique=True)
    product_name: Mapped[str] = mapped_column(String(150))
    category: Mapped[str] = mapped_column(String(100))
    brand: Mapped[str | None] = mapped_column(String(100))
    is_active: Mapped[bool] = mapped_column(default=True)


# --------------------------------------------------------------------- fact


class FactSales(Base):
    """One row per product line on a transaction."""

    __tablename__ = "fact_sales"
    __table_args__ = (
        Index("ix_fact_sales_date", "date_key"),
        Index("ix_fact_sales_store", "store_key"),
        Index("ix_fact_sales_product", "product_key"),
        Index("ix_fact_sales_transaction", "transaction_id"),
    )

    sales_id: Mapped[int] = mapped_column(primary_key=True)
    date_key: Mapped[int] = mapped_column(ForeignKey("dim_date.date_key"))
    time_of_day: Mapped[time | None] = mapped_column(Time)
    store_key: Mapped[int] = mapped_column(ForeignKey("dim_store.store_key"))
    product_key: Mapped[int] = mapped_column(ForeignKey("dim_product.product_key"))
    customer_key: Mapped[int | None]  # later phase: dim_customer
    promotion_key: Mapped[int | None]  # later phase: dim_promotion
    transaction_id: Mapped[str] = mapped_column(String(50))
    quantity: Mapped[int]
    unit_price: Mapped[Decimal] = mapped_column(Money)
    discount_amount: Mapped[Decimal] = mapped_column(Money, default=0)
    sales_amount: Mapped[Decimal] = mapped_column(Money)
    cost_amount: Mapped[Decimal] = mapped_column(Money)
    is_return: Mapped[bool] = mapped_column(default=False)
    load_id: Mapped[int | None] = mapped_column(ForeignKey("etl_load_log.load_id"))


# ------------------------------------------------------------ ETL support


class DataSource(Base):
    """R3: where the sales files come from."""

    __tablename__ = "data_source"
    __table_args__ = (
        CheckConstraint("source_type IN ('csv_folder', 'excel_folder')", name="ck_source_type"),
    )

    source_id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(100))
    source_type: Mapped[str] = mapped_column(String(20))
    path: Mapped[str] = mapped_column(String(500))
    is_active: Mapped[bool] = mapped_column(default=True)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, server_default=func.now(), onupdate=func.now()
    )


class EtlLoadLog(Base):
    """One row per file load: feeds the load-status page (R3) and error report (R5)."""

    __tablename__ = "etl_load_log"
    __table_args__ = (CheckConstraint(f"status IN {LOAD_STATUSES}", name="ck_load_status"),)

    load_id: Mapped[int] = mapped_column(primary_key=True)
    file_name: Mapped[str] = mapped_column(String(255))
    started_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())
    finished_at: Mapped[datetime | None] = mapped_column(DateTime)
    status: Mapped[str] = mapped_column(String(20), default="running")
    rows_read: Mapped[int] = mapped_column(default=0)
    rows_loaded: Mapped[int] = mapped_column(default=0)
    rows_rejected: Mapped[int] = mapped_column(default=0)
    loaded_by: Mapped[int | None] = mapped_column(ForeignKey("app_user.user_id"))


class EtlErrorRow(Base):
    """A rejected source row and why it was rejected (R5 error report)."""

    __tablename__ = "etl_error_row"

    error_id: Mapped[int] = mapped_column(primary_key=True)
    load_id: Mapped[int] = mapped_column(ForeignKey("etl_load_log.load_id"))
    source_line: Mapped[int]  # line number in the source file
    error_type: Mapped[str] = mapped_column(String(50))  # duplicate, missing_field, invalid_date...
    error_message: Mapped[str] = mapped_column(String(500))
    raw_data: Mapped[str] = mapped_column(Text)


# ----------------------------------------------------- published dashboards


class PublishedDashboard(Base):
    """R8: a dashboard view the Data Analyst shares. Holds the filters only, never the numbers."""

    __tablename__ = "published_dashboard"
    __table_args__ = (
        CheckConstraint("compare_with IN ('previous', 'year')", name="ck_published_compare"),
    )

    dashboard_id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(100), unique=True)
    # Empty = no filter.
    date_from: Mapped[date | None] = mapped_column(Date)
    date_to: Mapped[date | None] = mapped_column(Date)
    store_code: Mapped[str | None] = mapped_column(String(20))
    category: Mapped[str | None] = mapped_column(String(100))
    compare_with: Mapped[str] = mapped_column(String(10), default="previous")
    published_by: Mapped[int] = mapped_column(ForeignKey("app_user.user_id"))
    published_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())


# ---------------------------------------------------------------- audit log


class AuditLog(Base):
    """One row per important action on the platform: who did what, and when.

    Written by backend/audit.py. Never holds passwords or tokens.
    """

    __tablename__ = "audit_log"
    __table_args__ = (
        Index("ix_audit_log_occurred", "occurred_at"),
        Index("ix_audit_log_action", "action_type"),
        Index("ix_audit_log_user", "user_id"),
    )

    audit_id: Mapped[int] = mapped_column(primary_key=True)
    occurred_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())
    # Empty for a failed login with an unknown username.
    user_id: Mapped[int | None] = mapped_column(ForeignKey("app_user.user_id"))
    # The username as typed or as it was then, so the entry stays readable on its own.
    username: Mapped[str] = mapped_column(String(50))
    action_type: Mapped[str] = mapped_column(String(40))  # login, login_failed, user_created...
    detail: Mapped[str] = mapped_column(String(500), default="")

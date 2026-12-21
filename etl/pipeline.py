"""R4 + R5: read a sales file, validate and clean it, load it into the star schema.

Steps of run_load():
  1. Create an etl_load_log row with status "running" (committed, so the monitor sees it).
  2. Read the file (CSV or Excel) as text and check SOURCE_COLUMNS are present.
  3. Validate each row. A bad row goes to etl_error_row with one error_type:
       missing_field, invalid_date, invalid_number, negative_quantity, duplicate
  4. Add new stores, products and dates to dim_store, dim_product, dim_date.
  5. Insert the good rows into fact_sales:
       sales_amount = quantity * unit_price - discount_amount
       cost_amount  = quantity * unit_cost
  6. Reconcile: SUM(quantity) and SUM(sales_amount) in fact_sales for this load must equal
     the good rows' totals, or the whole load is rolled back.
  7. Update the load log: rows read / loaded / rejected, status, finished_at.
Steps 3 to 7 run in one transaction: a file is loaded completely or not at all.

correct_row() loads one rejected row after the analyst fixed it (same checks as above).

Load a whole folder from the command line (no login needed, loaded_by stays empty):
    python -m etl.pipeline data/generated
"""

import calendar
import csv
import io
import re
import sys
from dataclasses import dataclass
from datetime import date, datetime, time
from decimal import ROUND_HALF_UP, Decimal, InvalidOperation
from pathlib import Path

import pandas as pd
from sqlalchemy import func, insert, select, tuple_
from sqlalchemy.orm import Session

from db.models import DimDate, DimProduct, DimStore, EtlErrorRow, EtlLoadLog, FactSales
from db.session import SessionLocal
from etl.source_format import REQUIRED_COLUMNS, SOURCE_COLUMNS

CENT = Decimal("0.01")
DATE_PATTERN = re.compile(r"^\d{4}-\d{2}-\d{2}$")
TIME_PATTERN = re.compile(r"^\d{2}:\d{2}(:\d{2})?$")
NUMBER_PATTERN = re.compile(r"^-?\d+(\.\d+)?$")
CHUNK = 500  # rows per IN (...) lookup


class LoadFailed(Exception):
    """The whole file was rejected. The load log is already marked "failed"."""

    def __init__(self, load_id: int, message: str):
        super().__init__(message)
        self.load_id = load_id


class RowError(Exception):
    def __init__(self, error_type: str, message: str):
        super().__init__(message)
        self.error_type = error_type


@dataclass
class CleanRow:
    line: int
    transaction_id: str
    sale_date: date
    sale_time: time
    store_code: str
    store_name: str
    city: str
    product_code: str
    product_name: str
    category: str
    quantity: int
    unit_price: Decimal
    unit_cost: Decimal
    discount_amount: Decimal
    is_return: bool

    @property
    def sales_amount(self) -> Decimal:
        return (self.quantity * self.unit_price - self.discount_amount).quantize(CENT)

    @property
    def cost_amount(self) -> Decimal:
        return (self.quantity * self.unit_cost).quantize(CENT)


# ------------------------------------------------------------------ public


def run_load(file_path: Path, loaded_by_user_id: int | None, file_name: str | None = None) -> int:
    """Load one sales file and return its load_id. Raises LoadFailed if the file is unusable."""
    file_path = Path(file_path)
    with SessionLocal() as db:
        # started_at set here (not by the DB default) so it uses the same clock as finished_at.
        log = EtlLoadLog(file_name=file_name or file_path.name, status="running",
                         started_at=datetime.now(), loaded_by=loaded_by_user_id)
        db.add(log)
        db.commit()
        load_id = log.load_id

    try:
        table = read_file(file_path)
        with SessionLocal() as db:
            load_rows(db, load_id, table)
            db.commit()
    except Exception as error:  # noqa: BLE001 - every failure is recorded, then re-raised
        message = str(error) if isinstance(error, FileProblem) else (
            f"The file couldn't be loaded: {error}")
        mark_failed(load_id, message)
        raise LoadFailed(load_id, message) from error
    return load_id


# ------------------------------------------------------------------ reading


class FileProblem(Exception):
    """A problem with the whole file, written for the user."""


def read_file(path: Path) -> pd.DataFrame:
    try:
        if path.suffix.lower() == ".csv":
            try:
                table = pd.read_csv(path, dtype=str, keep_default_na=False, encoding="utf-8-sig")
            except UnicodeDecodeError:
                table = pd.read_csv(path, dtype=str, keep_default_na=False, encoding="cp1252")
        elif path.suffix.lower() == ".xlsx":
            table = pd.read_excel(path, dtype=str, keep_default_na=False)
        else:
            raise FileProblem(f"'{path.name}' is not a CSV or Excel (.xlsx) file.")
    except FileProblem:
        raise
    except Exception as error:
        raise FileProblem(f"'{path.name}' couldn't be opened. Check that it's a real CSV or "
                          "Excel file and not damaged, then try again.") from error

    table.columns = [str(column).strip().lower() for column in table.columns]
    missing = [column for column in REQUIRED_COLUMNS if column not in table.columns]
    if missing:
        raise FileProblem("The file is missing these columns: " + ", ".join(missing) + ".")
    if table.empty:
        raise FileProblem("The file has a header but no rows.")
    for column in SOURCE_COLUMNS:
        if column not in table.columns:
            table[column] = ""
    return table[SOURCE_COLUMNS]


# --------------------------------------------------------------- validating


def parse_decimal(value: str, field: str) -> Decimal:
    if not NUMBER_PATTERN.match(value):
        raise RowError("invalid_number", f"{field} is '{value}', which isn't a number.")
    try:
        return Decimal(value)
    except InvalidOperation:
        raise RowError("invalid_number", f"{field} is '{value}', which isn't a number.") from None


def parse_quantity(value: str) -> int:
    number = parse_decimal(value, "quantity")
    if number != number.to_integral_value():
        raise RowError("invalid_number", f"quantity is '{value}', which isn't a whole number.")
    return int(number)


def parse_date(value: str) -> date:
    if DATE_PATTERN.match(value):
        try:
            return date.fromisoformat(value)
        except ValueError:
            pass
    raise RowError("invalid_date", f"sale_date is '{value}', which isn't a real YYYY-MM-DD date.")


def parse_time(value: str) -> time:
    if TIME_PATTERN.match(value):
        try:
            return time.fromisoformat(value)
        except ValueError:
            pass
    raise RowError("invalid_date", f"sale_time is '{value}', which isn't a real HH:MM:SS time.")


def validate(line: int, raw: dict[str, str]) -> CleanRow:
    """Turn one text row into a CleanRow, or raise RowError with the first problem found."""
    for column in REQUIRED_COLUMNS:
        if raw[column] == "":
            raise RowError("missing_field", f"{column} is empty.")

    sale_date = parse_date(raw["sale_date"])
    sale_time = parse_time(raw["sale_time"])
    quantity = parse_quantity(raw["quantity"])
    unit_price = parse_decimal(raw["unit_price"], "unit_price").quantize(CENT, ROUND_HALF_UP)
    unit_cost = parse_decimal(raw["unit_cost"], "unit_cost").quantize(CENT, ROUND_HALF_UP)
    discount = parse_decimal(raw["discount_amount"] or "0", "discount_amount").quantize(
        CENT, ROUND_HALF_UP)

    flag = raw["is_return"] or "0"
    if flag not in ("0", "1"):
        raise RowError("invalid_number", f"is_return is '{flag}'; it must be 0 or 1.")
    is_return = flag == "1"

    for field, amount in (("unit_price", unit_price), ("unit_cost", unit_cost),
                          ("discount_amount", discount)):
        if amount < 0:
            raise RowError("invalid_number", f"{field} is {amount}; it can't be negative.")
    if quantity == 0:
        raise RowError("invalid_number", "quantity is 0.")
    if quantity < 0 and not is_return:
        raise RowError("negative_quantity",
                       f"quantity is {quantity} on a sale; only returns (is_return = 1) can be negative.")
    if quantity > 0 and is_return:
        raise RowError("invalid_number", f"quantity is {quantity} on a return; returns must be negative.")

    return CleanRow(
        line=line, transaction_id=raw["transaction_id"], sale_date=sale_date, sale_time=sale_time,
        store_code=raw["store_code"], store_name=raw["store_name"], city=raw["city"],
        product_code=raw["product_code"], product_name=raw["product_name"],
        category=raw["category"], quantity=quantity, unit_price=unit_price, unit_cost=unit_cost,
        discount_amount=discount, is_return=is_return,
    )


# ------------------------------------------------------------------ loading


def load_rows(db: Session, load_id: int, table: pd.DataFrame) -> None:
    good: list[CleanRow] = []
    errors: list[dict] = []
    seen: dict[tuple[str, str], int] = {}

    def reject(line: int, raw: dict, error_type: str, message: str) -> None:
        errors.append({"load_id": load_id, "source_line": line, "error_type": error_type,
                       "error_message": message[:500], "raw_data": raw_data_text(raw)})

    raw_by_line = {}
    for index, values in enumerate(table.itertuples(index=False, name=None)):
        line = index + 2  # line 1 is the header
        raw = {column: str(value).strip() for column, value in zip(SOURCE_COLUMNS, values)}
        raw_by_line[line] = raw
        try:
            row = validate(line, raw)
        except RowError as problem:
            reject(line, raw, problem.error_type, str(problem))
            continue
        key = (row.transaction_id, row.product_code)
        if key in seen:
            reject(line, raw, "duplicate",
                   f"Transaction {row.transaction_id} already has product {row.product_code} "
                   f"on line {seen[key]}.")
            continue
        seen[key] = line
        good.append(row)

    store_keys = ensure_stores(db, good)
    product_keys = ensure_products(db, good)
    ensure_dates(db, {row.sale_date for row in good})

    # Rows already loaded by an earlier import are duplicates too (re-importing is safe).
    already = loaded_keys(db, [(row.transaction_id, product_keys[row.product_code]) for row in good])
    fresh = []
    for row in good:
        if (row.transaction_id, product_keys[row.product_code]) in already:
            reject(row.line, raw_by_line[row.line], "duplicate",
                   f"Transaction {row.transaction_id} with product {row.product_code} "
                   "was already loaded by an earlier import.")
        else:
            fresh.append(row)

    if fresh:
        db.execute(insert(FactSales), [
            {"date_key": date_key(row.sale_date), "time_of_day": row.sale_time,
             "store_key": store_keys[row.store_code], "product_key": product_keys[row.product_code],
             "transaction_id": row.transaction_id, "quantity": row.quantity,
             "unit_price": row.unit_price, "discount_amount": row.discount_amount,
             "sales_amount": row.sales_amount, "cost_amount": row.cost_amount,
             "is_return": row.is_return, "load_id": load_id}
            for row in fresh
        ])
    if errors:
        errors.sort(key=lambda error: error["source_line"])
        db.execute(insert(EtlErrorRow), errors)

    reconcile(db, load_id, fresh)

    log = db.get(EtlLoadLog, load_id)
    log.rows_read = len(table)
    log.rows_loaded = len(fresh)
    log.rows_rejected = len(errors)
    log.status = "success" if not errors else ("partial" if fresh else "failed")
    log.finished_at = datetime.now()


def reconcile(db: Session, load_id: int, rows: list[CleanRow]) -> None:
    """R5 check: what landed in fact_sales must equal the good rows of the file."""
    count, quantity, sales = db.execute(
        select(func.count(), func.coalesce(func.sum(FactSales.quantity), 0),
               func.coalesce(func.sum(FactSales.sales_amount), 0))
        .where(FactSales.load_id == load_id)
    ).one()
    expected_sales = sum((row.sales_amount for row in rows), Decimal("0"))
    expected_quantity = sum(row.quantity for row in rows)
    if (count != len(rows) or int(quantity) != expected_quantity
            or Decimal(str(sales)).quantize(CENT) != expected_sales):
        raise FileProblem(
            f"Reconciliation failed: the file's good rows total {len(rows)} rows / "
            f"{expected_sales} but the database received {count} rows / {sales}. "
            "Nothing was loaded.")


def ensure_stores(db: Session, rows: list[CleanRow]) -> dict[str, int]:
    """Return store_code -> store_key, adding stores seen for the first time.
    Existing stores are left alone, so edits made in the app (R6) are kept."""
    codes = {row.store_code: row for row in rows}
    keys = dict(db.execute(select(DimStore.store_code, DimStore.store_key)
                           .where(DimStore.store_code.in_(codes))).all()) if codes else {}
    for code, row in codes.items():
        if code not in keys:
            store = DimStore(store_code=code, store_name=row.store_name or code, city=row.city or None)
            db.add(store)
            db.flush()
            keys[code] = store.store_key
    return keys


def ensure_products(db: Session, rows: list[CleanRow]) -> dict[str, int]:
    """Return product_code -> product_key, adding products seen for the first time."""
    codes = {row.product_code: row for row in rows}
    keys = {}
    code_list = list(codes)
    for start in range(0, len(code_list), CHUNK):
        chunk = code_list[start:start + CHUNK]
        keys.update(db.execute(select(DimProduct.product_code, DimProduct.product_key)
                               .where(DimProduct.product_code.in_(chunk))).all())
    for code, row in codes.items():
        if code not in keys:
            product = DimProduct(product_code=code, product_name=row.product_name or code,
                                 category=row.category or "Uncategorised")
            db.add(product)
            db.flush()
            keys[code] = product.product_key
    return keys


def ensure_dates(db: Session, days: set[date]) -> None:
    wanted = {date_key(day): day for day in days}
    keys = list(wanted)
    existing = set()
    for start in range(0, len(keys), CHUNK):
        existing.update(db.scalars(select(DimDate.date_key)
                                   .where(DimDate.date_key.in_(keys[start:start + CHUNK]))))
    new_days = [day for key, day in wanted.items() if key not in existing]
    if new_days:
        db.execute(insert(DimDate), [date_row(day) for day in new_days])


def loaded_keys(db: Session, keys: list[tuple[str, int]]) -> set[tuple[str, int]]:
    found = set()
    for start in range(0, len(keys), CHUNK):
        chunk = keys[start:start + CHUNK]
        found.update(tuple(row) for row in db.execute(
            select(FactSales.transaction_id, FactSales.product_key)
            .where(tuple_(FactSales.transaction_id, FactSales.product_key).in_(chunk))
        ))
    return found


def date_key(day: date) -> int:
    return day.year * 10000 + day.month * 100 + day.day


def date_row(day: date) -> dict:
    return {
        "date_key": date_key(day), "full_date": day, "year": day.year,
        "quarter": (day.month - 1) // 3 + 1, "month": day.month,
        "month_name": calendar.month_name[day.month], "day": day.day,
        "day_of_week": day.isoweekday(), "day_name": calendar.day_name[day.weekday()],
        "is_weekend": day.isoweekday() >= 6,
    }


def raw_data_text(raw: dict[str, str]) -> str:
    """One rejected row as a CSV line (values with commas or quotes are quoted)."""
    buffer = io.StringIO()
    csv.writer(buffer, lineterminator="").writerow(raw[column] for column in SOURCE_COLUMNS)
    return buffer.getvalue()


def parse_raw_data(text: str) -> dict[str, str] | None:
    """The reverse of raw_data_text(). None if the text isn't one row of SOURCE_COLUMNS."""
    if not text:
        return None
    try:
        values = next(csv.reader([text]))
    except (csv.Error, StopIteration):
        return None
    if len(values) != len(SOURCE_COLUMNS):
        return None
    return dict(zip(SOURCE_COLUMNS, values))


# --------------------------------------------------------------- correcting


class CorrectionRefused(Exception):
    """This error row can't be corrected (message written for the user)."""


def correct_row(db: Session, error_id: int, values: dict[str, str], corrected_by: str) -> None:
    """Load one rejected row after the analyst fixed it, in the load it came from.

    The row goes through the same checks as an import (validate + duplicate check). If it
    passes: it is inserted into fact_sales, the load's counts and status are updated, and
    the error row is kept as history with error_type "corrected". The caller commits.
    """
    error = db.get(EtlErrorRow, error_id, with_for_update=True)
    if error is None:
        raise LookupError("Rejected row not found.")
    if error.error_type == "corrected":
        raise CorrectionRefused("This row was already corrected and loaded.")
    if error.error_type == "file_error":
        raise CorrectionRefused("This was a problem with the whole file, not one row. "
                                "Fix the file and import it again.")
    unknown = set(values) - set(SOURCE_COLUMNS)
    if unknown:
        raise CorrectionRefused("Unknown columns: " + ", ".join(sorted(unknown)) + ".")

    raw = {column: str(values.get(column, "")).strip() for column in SOURCE_COLUMNS}
    row = validate(error.source_line, raw)  # RowError: still not valid, nothing changes

    store_keys = ensure_stores(db, [row])
    product_keys = ensure_products(db, [row])
    ensure_dates(db, {row.sale_date})
    if loaded_keys(db, [(row.transaction_id, product_keys[row.product_code])]):
        raise RowError("duplicate", f"Transaction {row.transaction_id} with product "
                       f"{row.product_code} is already loaded. Change one of them, or leave "
                       "this row rejected if it really is a duplicate.")

    db.execute(insert(FactSales), [{
        "date_key": date_key(row.sale_date), "time_of_day": row.sale_time,
        "store_key": store_keys[row.store_code], "product_key": product_keys[row.product_code],
        "transaction_id": row.transaction_id, "quantity": row.quantity,
        "unit_price": row.unit_price, "discount_amount": row.discount_amount,
        "sales_amount": row.sales_amount, "cost_amount": row.cost_amount,
        "is_return": row.is_return, "load_id": error.load_id,
    }])

    log = db.get(EtlLoadLog, error.load_id, with_for_update=True)
    log.rows_loaded += 1
    log.rows_rejected = max(log.rows_rejected - 1, 0)
    log.status = "success" if log.rows_rejected == 0 else "partial"

    # R5 check, as for an import: the load's rows in fact_sales must match its log.
    count = db.scalar(select(func.count()).where(FactSales.load_id == error.load_id))
    if count != log.rows_loaded:
        raise FileProblem(f"Reconciliation failed: the load log says {log.rows_loaded} rows "
                          f"but fact_sales has {count}. Nothing was changed.")

    error.error_type = "corrected"
    error.error_message = (f"Corrected by {corrected_by} on {datetime.now():%Y-%m-%d %H:%M}. "
                           f"The problem was: {error.error_message}")[:500]


def mark_failed(load_id: int, message: str) -> None:
    with SessionLocal() as db:
        log = db.get(EtlLoadLog, load_id)
        log.status = "failed"
        log.rows_loaded = 0
        log.finished_at = datetime.now()
        db.add(EtlErrorRow(load_id=load_id, source_line=0, error_type="file_error",
                           error_message=message[:500], raw_data=""))
        db.commit()


# ---------------------------------------------------------------- command line


def main(folder: Path) -> None:
    files = sorted([*folder.glob("sales_*.csv"), *folder.glob("sales_*.xlsx")])
    if not files:
        print(f"No sales_*.csv or sales_*.xlsx files in {folder}")
        return
    loaded = rejected = failed = 0
    for number, path in enumerate(files, start=1):
        try:
            load_id = run_load(path, loaded_by_user_id=None)
        except LoadFailed as error:
            failed += 1
            print(f"[{number}/{len(files)}] {path.name}: FAILED - {error}")
            continue
        with SessionLocal() as db:
            log = db.get(EtlLoadLog, load_id)
            loaded += log.rows_loaded
            rejected += log.rows_rejected
        print(f"[{number}/{len(files)}] {path.name}: {log.rows_loaded} loaded, "
              f"{log.rows_rejected} rejected")

    with SessionLocal() as db:
        quantity, sales = db.execute(select(func.coalesce(func.sum(FactSales.quantity), 0),
                                            func.coalesce(func.sum(FactSales.sales_amount), 0))).one()
    print(f"\nThis run: {loaded:,} rows loaded, {rejected:,} rejected, {failed} files failed.")
    print(f"fact_sales now holds quantity {int(quantity):,} and sales {Decimal(str(sales)):,.2f}.")


if __name__ == "__main__":
    main(Path(sys.argv[1]) if len(sys.argv) > 1 else Path("data/generated"))

"""The shape of a sales file, as a store's POS exports it.

This is the contract between scripts/generate_sample_data.py (which writes these files)
and etl/pipeline.py (which reads them). Change it in one place, here.
One row = one product line on a transaction.
"""

SOURCE_COLUMNS = [
    "transaction_id",   # e.g. "S01-20260115-000123"
    "sale_date",        # YYYY-MM-DD
    "sale_time",        # HH:MM:SS
    "store_code",       # e.g. "S01" -> dim_store
    "store_name",
    "city",
    "product_code",     # e.g. "P0042" -> dim_product
    "product_name",
    "category",
    "quantity",         # integer; negative only when is_return is true
    "unit_price",       # selling price per unit
    "unit_cost",        # cost per unit (needed for margin)
    "discount_amount",  # total discount on the line, 0 if none
    "is_return",        # 0 or 1
]

REQUIRED_COLUMNS = [c for c in SOURCE_COLUMNS if c not in ("discount_amount", "is_return")]

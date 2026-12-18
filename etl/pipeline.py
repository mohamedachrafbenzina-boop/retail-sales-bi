"""R4 + R5: read a sales file, validate and clean it, load it into the star schema.

Used by the Import page (app/pages/analyst_import.py).

TODO(R4, R5): build run_load() step by step:
  1. Create an etl_load_log row with status "running".
  2. Read the file with pandas (CSV or Excel) and check SOURCE_COLUMNS are present.
  3. Validate each row and send bad rows to etl_error_row with an error_type:
       duplicate, missing_field, invalid_date, invalid_number, negative_quantity
  4. Add new stores, products and dates to dim_store, dim_product, dim_date.
  5. Insert the good rows into fact_sales, computing:
       sales_amount = quantity * unit_price - discount_amount
       cost_amount  = quantity * unit_cost
  6. Update the load log: rows read / loaded / rejected, status, finished_at.
  7. Check: SUM(sales_amount) loaded == sum of good rows in the file (reconciliation).
"""

from pathlib import Path


def run_load(file_path: Path, loaded_by_user_id: int) -> int:
    """Load one sales file and return its load_id."""
    raise NotImplementedError("R4/R5: not built yet, see the TODO at the top of this file.")

# Data model

Star schema. Tables are defined in [`db/models.py`](../db/models.py).

```
                 dim_date
                    |
dim_store ---- fact_sales ---- dim_product
                    |
              etl_load_log ---- etl_error_row
```

## Fact table: `fact_sales`
One row per product line on a transaction.

| Column | Meaning |
|---|---|
| date_key | → `dim_date` (YYYYMMDD) |
| time_of_day | time of the sale |
| store_key | → `dim_store` |
| product_key | → `dim_product` |
| customer_key, promotion_key | empty for now (later phase) |
| transaction_id | groups lines of the same receipt |
| quantity, unit_price, discount_amount | from the source file |
| sales_amount | quantity × unit_price − discount_amount |
| cost_amount | quantity × unit_cost |
| is_return | true for returned items |
| load_id | → `etl_load_log`, which file this row came from |

## Dimensions
- `dim_date`: one row per day, with year, quarter, month, day name, weekend flag
- `dim_store`: store code, name, city, region
- `dim_product`: product code, name, category, brand

## Support tables
- `app_user`: login accounts and roles (admin, analyst, manager)
- `data_source`: where sales files come from (R3)
- `etl_load_log`: one row per file load, with row counts and status
- `etl_error_row`: rejected rows and why (R5 error report)
- `audit_log`: who did what, and when: time, user (empty for an unknown login), username,
  `action_type` (login, login_failed, user_created, file_imported, row_corrected…) and a plain-text detail.
  Never holds passwords. Written by `backend/audit.py`.

## KPI formulas (R7)
| KPI | Formula |
|---|---|
| Revenue | SUM(sales_amount) |
| Gross margin | SUM(sales_amount − cost_amount) |
| Margin % | gross margin / revenue |
| Average basket | revenue / COUNT(DISTINCT transaction_id) |
| Units per transaction | SUM(quantity) / COUNT(DISTINCT transaction_id) |
| Return rate | returned quantity / sold quantity |

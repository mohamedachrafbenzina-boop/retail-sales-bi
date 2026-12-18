"""Generate realistic fake sales files, one per store per month, like POS exports.

Run:  python -m scripts.generate_sample_data
Output goes to data/generated/ (not committed to Git).

TODO: build the generator. Suggested shape:
  - 5 to 10 stores in a few cities, about 100 products in 8 to 10 categories
  - 12 to 18 months of transactions, about 50k to 100k lines in total
  - Columns exactly as in etl/source_format.py: SOURCE_COLUMNS
  - Real-looking patterns so dashboards have something to show:
      one strong store and one weak one, a few best sellers, a December peak,
      weekends busier than weekdays
  - Some returns (is_return = 1) and discounts
  - 2 to 5% dirty rows on purpose, to test the cleaning (R5):
      duplicates, missing fields, invalid dates, negative quantities
  - Use a fixed random seed so everyone gets the same files
"""

from etl.source_format import SOURCE_COLUMNS  # noqa: F401  (use these columns)


def main() -> None:
    raise NotImplementedError("Sample data generator: not built yet, see the TODO above.")


if __name__ == "__main__":
    main()

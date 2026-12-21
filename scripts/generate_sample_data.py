"""Generate realistic fake sales files, one per store per month, like POS exports.

Run from the project root:
    python -m scripts.generate_sample_data               # Jun 2025 to 20 Dec 2026, about 105k lines
    python -m scripts.generate_sample_data --scale 0.1   # small and fast, for quick tests

Output in data/generated/ (not committed to Git):
    sales_<store>_<YYYY-MM>.csv   one file per store per month
    sales_S08_<YYYY-MM>.xlsx      store S08 exports Excel instead, to test both formats (R4)
    _manifest.json                what a perfect cleaning should find, to check R5

Same seed = same files on every laptop.

Patterns built in, so dashboards have something to find:
    - S01 Tunis Centre is the strongest store, S08 Gabes Sud the weakest
    - S07 Bizerte Port declines month after month; the others grow slowly
    - December peak, a smaller summer bump, quiet January-February
    - Saturdays and Sundays busier than weekdays; lunch and evening rush hours
    - A few best-selling products and a long tail of slow ones
    - Frozen food and beverages sell more in summer
    - More discounts in December, about 1.5% of lines are returns

Dirty rows added on purpose (about 3%), for the cleaning step (R5) to catch:
    duplicate, missing_field, invalid_date, negative_quantity, invalid_number
"""

import argparse
import calendar
import csv
import json
import random
from datetime import date
from decimal import Decimal
from itertools import accumulate
from pathlib import Path

import pandas as pd

from etl.source_format import SOURCE_COLUMNS

OUTPUT_DIR = Path(__file__).resolve().parent.parent / "data" / "generated"

FIRST_MONTH = date(2025, 6, 1)
MONTH_COUNT = 19
LAST_SALE_DAY = date(2026, 12, 20)  # the current month stops here, like a live system
BASE_TRANSACTIONS_PER_DAY = 8
DIRTY_ROW_RATE = 0.03
RETURN_RATE = 0.015
EXCEL_STORE = "S08"

# code, name, city, traffic (vs. an average store), monthly trend
STORES = [
    ("S01", "Tunis Centre", "Tunis", 1.6, 0.010),
    ("S02", "Lac 2", "Tunis", 1.3, 0.012),
    ("S03", "Ariana Ville", "Ariana", 1.0, 0.008),
    ("S04", "Sfax Medina", "Sfax", 1.1, 0.010),
    ("S05", "Sousse Corniche", "Sousse", 1.0, 0.015),
    ("S06", "Nabeul", "Nabeul", 0.8, 0.008),
    ("S07", "Bizerte Port", "Bizerte", 0.75, -0.015),
    ("S08", "Gabes Sud", "Gabes", 0.45, 0.005),
]

# category: (min price, max price, min margin, max margin, products)
CATALOG = {
    "Beverages": (0.8, 15, 0.20, 0.40, [
        "Mineral Water 1.5L", "Orange Juice 1L", "Cola 1L", "Sparkling Water 1L",
        "Green Tea 25 bags", "Ground Coffee 250g", "Espresso Capsules x10",
        "Apple Juice 1L", "Energy Drink 250ml", "Lemon Soda 33cl"]),
    "Dairy": (1.0, 12, 0.15, 0.30, [
        "Fresh Milk 1L", "Plain Yogurt x4", "Butter 250g", "Cheddar 200g", "Fresh Cream 20cl",
        "Fruit Yogurt x4", "Mozzarella 125g", "Feta 200g", "Eggs x12", "Greek Yogurt 500g"]),
    "Bakery": (0.3, 8, 0.40, 0.60, [
        "Baguette", "Croissant", "Whole Wheat Bread", "Sliced Bread", "Chocolate Muffin",
        "Brioche", "Pita x6", "Cookies 200g", "Cake Slice", "Rusks 300g"]),
    "Grocery": (1.0, 25, 0.15, 0.30, [
        "Pasta 500g", "Rice 1kg", "Olive Oil 1L", "Sunflower Oil 1L", "Flour 1kg",
        "Sugar 1kg", "Tomato Paste 400g", "Couscous 1kg", "Canned Tuna 160g", "Harissa 135g"]),
    "Fruits & Vegetables": (1.0, 10, 0.25, 0.45, [
        "Tomatoes 1kg", "Potatoes 1kg", "Onions 1kg", "Apples 1kg", "Bananas 1kg",
        "Oranges 1kg", "Peppers 1kg", "Dates 500g", "Lemons 1kg", "Cucumbers 1kg"]),
    "Meat & Fish": (6.0, 60, 0.15, 0.30, [
        "Chicken Breast 1kg", "Minced Beef 500g", "Lamb Chops 1kg", "Turkey Slices 200g",
        "Merguez 500g", "Salmon Fillet 300g", "Sardines 1kg", "Shrimp 500g",
        "Beef Steak 500g", "Chicken Wings 1kg"]),
    "Household": (2.0, 35, 0.30, 0.45, [
        "Laundry Detergent 3L", "Dish Soap 750ml", "Bleach 1L", "Paper Towels x4",
        "Toilet Paper x12", "Trash Bags x30", "Sponges x5", "Glass Cleaner 500ml",
        "Fabric Softener 2L", "Floor Cleaner 1L"]),
    "Personal Care": (2.0, 40, 0.35, 0.50, [
        "Shampoo 400ml", "Toothpaste 75ml", "Shower Gel 500ml", "Deodorant 150ml",
        "Hand Soap 300ml", "Toothbrush", "Body Lotion 400ml", "Razor x5",
        "Cotton Pads x80", "Sunscreen 200ml"]),
    "Snacks": (1.0, 15, 0.30, 0.45, [
        "Potato Chips 150g", "Chocolate Bar 100g", "Salted Peanuts 200g", "Biscuits 300g",
        "Popcorn 100g", "Wafers 150g", "Almonds 200g", "Pretzels 200g",
        "Candy Mix 250g", "Cereal Bars x6"]),
    "Frozen": (3.0, 25, 0.25, 0.40, [
        "Frozen Pizza", "Ice Cream 1L", "Frozen Peas 1kg", "French Fries 1kg",
        "Fish Fingers x10", "Frozen Spinach 750g", "Chicken Nuggets 500g",
        "Ice Cream Cones x4", "Frozen Berries 500g", "Puff Pastry 500g"]),
}

BEST_SELLERS = ["Baguette", "Mineral Water 1.5L", "Fresh Milk 1L", "Eggs x12",
                "Tomatoes 1kg", "Plain Yogurt x4"]

SUMMER_CATEGORIES = {"Frozen": 1.6, "Beverages": 1.3}
SUMMER_MONTHS = {6, 7, 8}

MONTH_FACTOR = {1: 0.85, 2: 0.85, 3: 0.95, 4: 1.0, 5: 1.0, 6: 1.05,
                7: 1.15, 8: 1.15, 9: 1.0, 10: 1.0, 11: 1.1, 12: 1.45}
WEEKDAY_FACTOR = [0.85, 0.85, 0.9, 0.95, 1.1, 1.4, 1.2]  # Monday ... Sunday
HOUR_WEIGHTS = {9: 3, 10: 4, 11: 6, 12: 9, 13: 8, 14: 5, 15: 4, 16: 5,
                17: 8, 18: 10, 19: 9, 20: 6, 21: 3}

DIRTY_TYPES = {"duplicate": 35, "missing_field": 20, "invalid_date": 15,
               "negative_quantity": 15, "invalid_number": 15}


def build_products(rng: random.Random) -> list[dict]:
    products = []
    for category, (low, high, margin_low, margin_high, names) in CATALOG.items():
        for name in names:
            price = round(rng.uniform(low, high), 2)
            margin = rng.uniform(margin_low, margin_high)
            products.append({
                "category": category,
                "product_name": name,
                "unit_price": price,
                "unit_cost": round(price * (1 - margin), 2),
            })

    # Everyday staples sell best, then a long tail: popularity falls with rank.
    staples = [p for p in products if p["product_name"] in BEST_SELLERS]
    others = [p for p in products if p["product_name"] not in BEST_SELLERS]
    rng.shuffle(others)
    staples.sort(key=lambda p: BEST_SELLERS.index(p["product_name"]))
    rank_of = {id(p): rank for rank, p in enumerate(staples + others, start=1)}
    for number, product in enumerate(products, start=1):
        rank = rank_of[id(product)]
        product["product_code"] = f"P{number:03d}"
        product["popularity"] = 1 / rank**0.9
    return products


def month_starts() -> list[date]:
    months, year, month = [], FIRST_MONTH.year, FIRST_MONTH.month
    for _ in range(MONTH_COUNT):
        months.append(date(year, month, 1))
        year, month = (year + 1, 1) if month == 12 else (year, month + 1)
    return months


def cumulative_weights(products: list[dict], month: int) -> list[float]:
    boost = SUMMER_CATEGORIES if month in SUMMER_MONTHS else {}
    weights = [p["popularity"] * boost.get(p["category"], 1) for p in products]
    return list(accumulate(weights))


def pick_distinct(rng: random.Random, products: list[dict], cum_weights, count: int) -> list[dict]:
    """Pick `count` different products: a receipt lists each product once, with a quantity."""
    chosen: list[dict] = []
    while len(chosen) < count:
        product = rng.choices(products, cum_weights=cum_weights)[0]
        if product not in chosen:
            chosen.append(product)
    return chosen


def random_time(rng: random.Random) -> str:
    hour = rng.choices(list(HOUR_WEIGHTS), weights=list(HOUR_WEIGHTS.values()))[0]
    return f"{hour:02d}:{rng.randrange(60):02d}:{rng.randrange(60):02d}"


def make_line(store, product, transaction_id, day, time, quantity, discount, is_return):
    code, name, city, _, _ = store
    return {
        "transaction_id": transaction_id,
        "sale_date": day.isoformat(),
        "sale_time": time,
        "store_code": code,
        "store_name": name,
        "city": city,
        "product_code": product["product_code"],
        "product_name": product["product_name"],
        "category": product["category"],
        "quantity": quantity,
        "unit_price": product["unit_price"],
        "unit_cost": product["unit_cost"],
        "discount_amount": discount,
        "is_return": int(is_return),
        "_clean": True,
    }


def generate_store_month(rng, store, products, month_start, month_index, scale) -> list[dict]:
    code, _, _, traffic, trend = store
    cum_weights = cumulative_weights(products, month_start.month)
    discount_chance = 0.15 if month_start.month == 12 else 0.08
    days_in_month = calendar.monthrange(month_start.year, month_start.month)[1]
    lines = []

    for day_number in range(1, days_in_month + 1):
        day = month_start.replace(day=day_number)
        if day > LAST_SALE_DAY:
            break
        expected = (BASE_TRANSACTIONS_PER_DAY * scale * traffic
                    * WEEKDAY_FACTOR[day.weekday()] * MONTH_FACTOR[day.month]
                    * (1 + trend * month_index))
        transactions = max(0, round(rng.gauss(expected, expected**0.5)))

        for number in range(1, transactions + 1):
            transaction_id = f"{code}-{day:%Y%m%d}-{number:04d}"
            time = random_time(rng)
            line_count = rng.choices([1, 2, 3, 4, 5, 6], weights=[30, 28, 20, 12, 6, 4])[0]
            for product in pick_distinct(rng, products, cum_weights, line_count):
                quantity = rng.choices([1, 2, 3, 4], weights=[70, 18, 8, 4])[0]
                discount = 0.0
                if rng.random() < discount_chance:
                    rate = rng.choice([0.05, 0.10, 0.15, 0.20])
                    discount = round(quantity * product["unit_price"] * rate, 2)
                lines.append(make_line(store, product, transaction_id, day, time,
                                       quantity, discount, is_return=False))

        returns = sum(rng.random() < RETURN_RATE for _ in range(transactions * 2))
        for number in range(1, returns + 1):
            product = rng.choices(products, cum_weights=cum_weights)[0]
            lines.append(make_line(store, product, f"{code}-{day:%Y%m%d}-R{number:03d}",
                                   day, random_time(rng), -rng.choice([1, 1, 2]), 0.0,
                                   is_return=True))
    return lines


def corrupt(rng: random.Random, line: dict, error_type: str) -> None:
    """Break one clean line in place, the way real exports break."""
    line["_clean"] = False
    if error_type == "missing_field":
        line[rng.choice(["transaction_id", "sale_date", "store_code",
                         "product_code", "quantity", "unit_price"])] = ""
    elif error_type == "invalid_date":
        y, m, d = line["sale_date"].split("-")
        line["sale_date"] = rng.choice([f"{y}-02-30", f"{d}/{m}/{y}", f"{y}-13-{d}", "N/A"])
    elif error_type == "negative_quantity":
        line["quantity"] = -abs(line["quantity"])
    elif error_type == "invalid_number":
        field = rng.choice(["quantity", "unit_price", "unit_cost"])
        line[field] = rng.choice(["abc", "N/A", "12..5", "1O"])


def add_dirty_rows(rng: random.Random, lines: list[dict], counts: dict) -> list[dict]:
    dirty_total = round(len(lines) * DIRTY_ROW_RATE)
    types = rng.choices(list(DIRTY_TYPES), weights=list(DIRTY_TYPES.values()), k=dirty_total)
    sale_lines = [line for line in lines if not line["is_return"]]

    # Break lines first, then duplicate lines that are still clean.
    for error_type in (t for t in types if t != "duplicate"):
        candidates = [line for line in rng.sample(sale_lines, min(20, len(sale_lines)))
                      if line["_clean"]]
        if candidates:
            corrupt(rng, candidates[0], error_type)
            counts[error_type] += 1

    for _ in range(types.count("duplicate")):
        original = rng.choice(sale_lines)
        if not original["_clean"]:
            continue
        copy = {**original, "_clean": False}
        lines.insert(rng.randrange(len(lines) + 1), copy)
        counts["duplicate"] += 1
    return lines


def write_file(lines: list[dict], path: Path) -> None:
    if path.suffix == ".xlsx":
        pd.DataFrame(lines, columns=SOURCE_COLUMNS).to_excel(path, index=False)
        return
    with path.open("w", newline="", encoding="utf-8") as file:
        writer = csv.DictWriter(file, fieldnames=SOURCE_COLUMNS, extrasaction="ignore")
        writer.writeheader()
        writer.writerows(lines)


def line_amount(line: dict) -> Decimal:
    gross = Decimal(str(line["unit_price"])) * line["quantity"]
    return gross - Decimal(str(line["discount_amount"]))


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--seed", type=int, default=42, help="same seed = same data (default 42)")
    parser.add_argument("--scale", type=float, default=1.0, help="volume multiplier (default 1.0)")
    parser.add_argument("--out", type=Path, default=OUTPUT_DIR, help="output folder")
    args = parser.parse_args()

    rng = random.Random(args.seed)
    args.out.mkdir(parents=True, exist_ok=True)
    for old_file in [*args.out.glob("sales_*.*"), *args.out.glob("_manifest.json")]:
        old_file.unlink()

    products = build_products(rng)
    counts = {error_type: 0 for error_type in DIRTY_TYPES}
    total_rows = clean_rows = 0
    clean_quantity, clean_sales = 0, Decimal("0")
    files = []

    for month_index, month_start in enumerate(month_starts()):
        for store in STORES:
            lines = generate_store_month(rng, store, products, month_start, month_index, args.scale)
            lines = add_dirty_rows(rng, lines, counts)

            extension = "xlsx" if store[0] == EXCEL_STORE else "csv"
            path = args.out / f"sales_{store[0]}_{month_start:%Y-%m}.{extension}"
            write_file(lines, path)
            files.append(path.name)

            total_rows += len(lines)
            for line in lines:
                if line["_clean"]:
                    clean_rows += 1
                    clean_quantity += line["quantity"]
                    clean_sales += line_amount(line)

    manifest = {
        "seed": args.seed,
        "scale": args.scale,
        "period": f"{month_starts()[0]:%Y-%m-%d} to {LAST_SALE_DAY:%Y-%m-%d}",
        "files": len(files),
        "stores": len(STORES),
        "products": len(products),
        "total_rows": total_rows,
        "expected_clean_rows": clean_rows,
        "expected_rejected_rows": counts,
        "expected_clean_totals": {
            "quantity": clean_quantity,
            "sales_amount": str(clean_sales.quantize(Decimal("0.01"))),
        },
        "note": "After loading every file, fact_sales should match these clean totals (R5 check).",
    }
    (args.out / "_manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")

    print(f"{len(files)} files, {total_rows:,} rows in {args.out}")
    print(f"Clean rows: {clean_rows:,}   revenue: {clean_sales:,.2f}")
    print("Dirty rows on purpose: " + ", ".join(f"{k} {v}" for k, v in counts.items()))


if __name__ == "__main__":
    main()

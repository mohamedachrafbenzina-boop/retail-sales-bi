"""R14: turn the dashboard numbers into a CSV, Excel or PDF file.

Only lays out numbers computed in backend/routers/kpis.py; never computes a KPI here.
"""

import csv
import io
from dataclasses import dataclass
from xml.sax.saxutils import escape

from openpyxl import Workbook
from openpyxl.styles import Font
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import CondPageBreak, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from backend.schemas import KpiSummary, ProductRanking, StoreSales, TrendMonth

TITLE = "Retail Sales BI: executive dashboard"
INK, HAIRLINE = colors.HexColor("#0E1116"), colors.HexColor("#D8D9DF")


@dataclass
class Report:
    scope: dict[str, str]  # period, stores, categories: what the numbers cover
    summary: KpiSummary
    trend: list[TrendMonth]
    stores: list[StoreSales]
    products: ProductRanking


def _percent(ratio: float | None) -> float | None:
    return None if ratio is None else round(ratio * 100, 2)


def _tables(r: Report) -> dict[str, list[list]]:
    """Section title -> rows, the first row being the headers. The same for the three formats."""
    s = r.summary
    product_header = ["Product", "Category", "Revenue (TND)", "Margin %", "Units"]

    def product_rows(items):
        return [[p.product_name, p.category, p.revenue, _percent(p.margin_pct), p.quantity] for p in items]

    return {
        "Key figures": [
            ["KPI", "Value"],
            ["Revenue (TND)", s.revenue],
            ["Gross margin (TND)", s.gross_margin],
            ["Margin %", _percent(s.margin_pct)],
            ["Units sold", s.quantity],
            ["Transactions", s.transactions],
            ["Average basket (TND)", s.average_basket],
            ["Units per transaction", s.units_per_transaction],
            ["Return rate %", _percent(s.return_rate)],
        ],
        "Monthly trend": [
            ["Month", "Revenue (TND)", "Gross margin (TND)", "Transactions", "Note"],
            *[[f"{m.month:%Y-%m}", m.revenue, m.gross_margin, m.transactions, "Partial month" if m.partial else ""]
              for m in r.trend],
        ],
        "Stores": [
            ["Store", "City", "Revenue (TND)", "Margin %", "Transactions", "Average basket (TND)"],
            *[[x.store_name, x.city, x.revenue, _percent(x.margin_pct), x.transactions, x.average_basket]
              for x in r.stores],
        ],
        "Best products": [product_header, *product_rows(r.products.best)],
        "Worst products": [product_header, *product_rows(r.products.worst)],
    }


def _safe(value):
    """Names come from imported files: stop Excel from running one that looks like a formula."""
    return f"'{value}" if isinstance(value, str) and value.startswith(("=", "+", "-", "@", "\t", "\r")) else value


def csv_bytes(rows: list[list]) -> bytes:
    text = io.StringIO()
    csv.writer(text).writerows([_safe(v) for v in row] for row in rows)
    return text.getvalue().encode("utf-8-sig")  # the BOM makes Excel read accents correctly


def to_csv(r: Report) -> bytes:
    rows = [[TITLE], *[[k, v] for k, v in r.scope.items()]]
    for title, table in _tables(r).items():
        rows += [[], [title], *table]
    return csv_bytes(rows)


def to_xlsx(r: Report) -> bytes:
    book = Workbook()
    book.remove(book.active)
    for title, table in _tables(r).items():
        sheet = book.create_sheet(title)
        intro = [*r.scope.items(), ()] if title == "Key figures" else []
        for row in [*intro, *table]:
            sheet.append([_safe(v) for v in row])
        for cell in sheet[len(intro) + 1]:
            cell.font = Font(bold=True)
        for column in sheet.columns:
            for cell in column:
                if isinstance(cell.value, float):
                    cell.number_format = "#,##0.00"
            width = max(len(str(cell.value or "")) for cell in column)
            sheet.column_dimensions[column[0].column_letter].width = min(width + 3, 48)
    output = io.BytesIO()
    book.save(output)
    return output.getvalue()


def _pdf_text(value) -> str:
    if value is None:
        return "-"
    if isinstance(value, float):
        return f"{value:,.2f}"
    return f"{value:,}" if isinstance(value, int) else str(value)


def to_pdf(r: Report) -> bytes:
    styles = getSampleStyleSheet()
    story = [Paragraph(TITLE, styles["Title"])]
    story += [Paragraph(f"<b>{escape(k)}:</b> {escape(v)}", styles["Normal"]) for k, v in r.scope.items()]
    for title, rows in _tables(r).items():
        table = Table([[_pdf_text(v) for v in row] for row in rows], repeatRows=1, hAlign="LEFT")
        style = [
            ("FONTSIZE", (0, 0), (-1, -1), 8),
            ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
            ("TEXTCOLOR", (0, 0), (-1, -1), INK),
            ("LINEBELOW", (0, 0), (-1, 0), 0.8, INK),
            ("LINEBELOW", (0, 1), (-1, -1), 0.4, HAIRLINE),
        ]
        numeric = [i for i in range(len(rows[0])) if any(isinstance(row[i], (int, float)) for row in rows[1:])]
        style += [("ALIGN", (i, 0), (i, -1), "RIGHT") for i in numeric]
        table.setStyle(TableStyle(style))
        story += [CondPageBreak(60 * mm), Spacer(1, 6 * mm), Paragraph(title, styles["Heading2"])]
        story.append(table if len(rows) > 1 else Paragraph("No sales for these filters.", styles["Normal"]))
    output = io.BytesIO()
    SimpleDocTemplate(output, pagesize=A4, title=TITLE, author="Retail Sales BI",
                      leftMargin=18 * mm, rightMargin=18 * mm, topMargin=16 * mm, bottomMargin=16 * mm).build(story)
    return output.getvalue()


EXPORTERS = {
    "csv": (to_csv, "text/csv; charset=utf-8"),
    "xlsx": (to_xlsx, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"),
    "pdf": (to_pdf, "application/pdf"),
}

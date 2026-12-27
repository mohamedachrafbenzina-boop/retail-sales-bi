"""R3, R4, R5: load monitoring, file import, error report, correcting rejected rows."""

import shutil
from datetime import datetime
from pathlib import Path
from typing import NoReturn

from fastapi import APIRouter, Depends, HTTPException, Response, UploadFile, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from backend import audit
from backend.deps import ADMIN, ANALYST, get_db, require_roles
from backend.export import csv_bytes
from backend.schemas import ErrorRowOut, LoadOut, RowCorrection
from db.models import AppUser, DimDate, EtlErrorRow, EtlLoadLog, FactSales
from db.session import DATA_DIR
from etl.pipeline import CorrectionRefused, FileProblem, LoadFailed, RowError, correct_row, run_load

router = APIRouter(prefix="/etl", tags=["etl"])

UPLOAD_DIR = DATA_DIR / "uploads"
ALLOWED_EXTENSIONS = {".csv", ".xlsx"}
MAX_UPLOAD_BYTES = 50 * 1024 * 1024


@router.get("/loads", response_model=list[LoadOut])
def list_loads(
    limit: int = 50,
    db: Session = Depends(get_db),
    _: AppUser = Depends(require_roles(ADMIN, ANALYST)),
) -> list[LoadOut]:
    query = select(EtlLoadLog).order_by(EtlLoadLog.load_id.desc()).limit(min(limit, 500))
    return with_sales_period(db, list(db.scalars(query)))


@router.get("/loads/{load_id}/errors", response_model=list[ErrorRowOut])
def load_errors(
    load_id: int,
    db: Session = Depends(get_db),
    _: AppUser = Depends(require_roles(ADMIN, ANALYST)),
) -> list[EtlErrorRow]:
    if db.get(EtlLoadLog, load_id) is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Load not found.")
    query = select(EtlErrorRow).where(EtlErrorRow.load_id == load_id).order_by(EtlErrorRow.source_line)
    return list(db.scalars(query))


@router.get("/loads/{load_id}/errors/export")
def export_errors(
    load_id: int,
    db: Session = Depends(get_db),
    user: AppUser = Depends(require_roles(ANALYST)),
) -> Response:
    """The error report of one load as CSV, to send back to the store."""
    load = db.get(EtlLoadLog, load_id)
    if load is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Load not found.")
    query = select(EtlErrorRow).where(EtlErrorRow.load_id == load_id).order_by(EtlErrorRow.source_line)
    rows = [[r.source_line, r.error_type, r.error_message, r.raw_data] for r in db.scalars(query)]
    content = csv_bytes([["line", "problem", "reason", "original_row"], *rows])
    audit.record(db, "errors_exported", user=user,
                 detail=f"{len(rows):,} error rows of {load.file_name} (load {load_id}).")
    db.commit()
    return Response(content, media_type="text/csv; charset=utf-8",
                    headers={"Content-Disposition": f'attachment; filename="errors_load_{load_id}.csv"'})


@router.post("/errors/{error_id}/correct", response_model=ErrorRowOut)
def correct_error_row(
    error_id: int,
    body: RowCorrection,
    db: Session = Depends(get_db),
    user: AppUser = Depends(require_roles(ANALYST)),
) -> EtlErrorRow:
    """R5: the analyst fixes a rejected row; it is checked again and loaded into its load."""
    before = db.get(EtlErrorRow, error_id)
    problem = before.error_type if before else ""
    try:
        correct_row(db, error_id, body.values, corrected_by=user.full_name or user.username)
        load = db.get(EtlLoadLog, before.load_id)
        audit.record(db, "row_corrected", user=user,
                     detail=f"Fixed line {before.source_line} of {load.file_name} "
                            f"(load {load.load_id}, was {problem}) and loaded it.")
        db.commit()
    except LookupError as error:
        db.rollback()
        raise HTTPException(status.HTTP_404_NOT_FOUND, str(error)) from None
    except (RowError, CorrectionRefused, FileProblem) as error:
        db.rollback()
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, str(error)) from None
    return db.get(EtlErrorRow, error_id)


@router.post("/import", response_model=LoadOut, status_code=status.HTTP_201_CREATED)
def import_file(
    file: UploadFile,
    db: Session = Depends(get_db),
    user: AppUser = Depends(require_roles(ANALYST)),
) -> LoadOut:
    extension = Path(file.filename or "").suffix.lower()
    if extension not in ALLOWED_EXTENSIONS:
        refuse_import(db, user, status.HTTP_422_UNPROCESSABLE_CONTENT,
                      f"'{file.filename}' is not a CSV or Excel file (.csv, .xlsx).")
    if file.size is not None and file.size > MAX_UPLOAD_BYTES:
        refuse_import(db, user, status.HTTP_413_CONTENT_TOO_LARGE,
                      f"'{file.filename}' is larger than 50 MB.")

    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    safe_name = Path(file.filename).name
    saved = UPLOAD_DIR / f"{datetime.now():%Y%m%d-%H%M%S}_{safe_name}"
    with saved.open("wb") as target:
        shutil.copyfileobj(file.file, target)

    return load_file(db, user, saved, safe_name)


def load_file(db: Session, user: AppUser, path: Path, name: str) -> LoadOut:
    """Load a file already on the server and record it in the audit log (upload or data source)."""
    try:
        load_id = run_load(path, loaded_by_user_id=user.user_id, file_name=name)
    except LoadFailed as error:
        # The failed load is in the log and the error report; tell the user why right away.
        refuse_import(db, user, status.HTTP_422_UNPROCESSABLE_CONTENT, str(error),
                      detail=f"{name}: nothing loaded. {error}")
    # run_load saved through its own session. MySQL keeps showing this session the data as it was
    # at its first query, so end that transaction or the new load isn't visible (load is None).
    db.commit()
    load = db.get(EtlLoadLog, load_id)
    # Every row rejected (for example the file was already imported) counts as a failed import.
    audit.record(db, "file_imported" if load.rows_loaded else "import_failed", user=user,
                 detail=f"{name} (load {load_id}): {load.rows_loaded:,} rows loaded, "
                        f"{load.rows_rejected:,} rejected.")
    db.commit()
    return with_sales_period(db, [load])[0]


def refuse_import(db: Session, user: AppUser, status_code: int, message: str,
                  detail: str | None = None) -> NoReturn:
    """Record the failed import in the audit log, then tell the analyst why."""
    audit.record(db, "import_failed", user=user, detail=detail or message)
    db.commit()
    raise HTTPException(status_code, message)


def with_sales_period(db: Session, loads: list[EtlLoadLog]) -> list[LoadOut]:
    """Attach the first and last sale date each load put in fact_sales (one grouped query)."""
    ids = [load.load_id for load in loads]
    periods = {}
    if ids:
        rows = db.execute(
            select(FactSales.load_id, func.min(DimDate.full_date), func.max(DimDate.full_date))
            .join(DimDate, DimDate.date_key == FactSales.date_key)
            .where(FactSales.load_id.in_(ids))
            .group_by(FactSales.load_id)
        )
        periods = {load_id: (first, last) for load_id, first, last in rows}
    result = []
    for load in loads:
        first, last = periods.get(load.load_id, (None, None))
        result.append(LoadOut.model_validate(load).model_copy(update={"sales_from": first, "sales_to": last}))
    return result

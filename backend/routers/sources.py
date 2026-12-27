"""R3: where the sales files come from.

The Admin registers folders; the Data Analyst imports the new files found in them.
Each file goes through the same import as an upload (R4, R5).
"""

from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from backend import audit
from backend.deps import ADMIN, ANALYST, get_db, require_roles
from backend.routers.etl import MAX_UPLOAD_BYTES, load_file, refuse_import
from backend.schemas import LoadOut, SourceCreate, SourceFileOut, SourceImport, SourceOut, SourceUpdate
from db.models import AppUser, DataSource, EtlLoadLog
from db.session import PROJECT_ROOT

router = APIRouter(prefix="/sources", tags=["data sources"])

can_read = require_roles(ADMIN, ANALYST)
EXTENSIONS = {"csv_folder": ".csv", "excel_folder": ".xlsx"}


@router.get("", response_model=list[SourceOut])
def list_sources(db: Session = Depends(get_db), _: AppUser = Depends(can_read)) -> list[DataSource]:
    return list(db.scalars(select(DataSource).order_by(DataSource.name)))


@router.post("", response_model=SourceOut, status_code=status.HTTP_201_CREATED)
def create_source(
    body: SourceCreate, db: Session = Depends(get_db), admin: AppUser = Depends(require_roles(ADMIN))
) -> DataSource:
    check_name(db, body.name)
    folder(body.path)
    source = DataSource(**body.model_dump())
    db.add(source)
    audit.record(db, "source_created", user=admin, detail=f"Added '{source.name}' ({source.path}).")
    db.commit()
    db.refresh(source)
    return source


@router.patch("/{source_id}", response_model=SourceOut)
def update_source(
    source_id: int, body: SourceUpdate, db: Session = Depends(get_db),
    admin: AppUser = Depends(require_roles(ADMIN)),
) -> DataSource:
    source = get_source(db, source_id)
    if body.name is not None:
        check_name(db, body.name, except_id=source_id)
    if body.path is not None and body.path != source.path:
        folder(body.path)
    name = source.name
    changes = audit.apply_changes(source, body.model_dump(exclude_none=True))
    if changes:
        audit.record(db, "source_updated", user=admin, detail=f"'{name}': {changes}.")
    db.commit()
    db.refresh(source)
    return source


@router.get("/{source_id}/files", response_model=list[SourceFileOut])
def list_files(
    source_id: int, db: Session = Depends(get_db), _: AppUser = Depends(can_read)
) -> list[SourceFileOut]:
    """The sales files in the folder: new, already loaded, or tried without success."""
    paths = source_files(get_source(db, source_id))
    # A file counts as loaded when an import with the same name loaded at least one row.
    loaded = dict(db.execute(
        select(EtlLoadLog.file_name, func.max(EtlLoadLog.rows_loaded)).group_by(EtlLoadLog.file_name)
    ).all())
    return [
        SourceFileOut(
            file_name=path.name, size=path.stat().st_size,
            state="new" if path.name not in loaded else "loaded" if loaded[path.name] else "failed",
        )
        for path in paths
    ]


@router.post("/{source_id}/import", response_model=LoadOut, status_code=status.HTTP_201_CREATED)
def import_source_file(
    source_id: int, body: SourceImport, db: Session = Depends(get_db),
    analyst: AppUser = Depends(require_roles(ANALYST)),
) -> LoadOut:
    source = get_source(db, source_id)
    if not source.is_active:
        raise HTTPException(status.HTTP_409_CONFLICT, f"The data source '{source.name}' is turned off.")
    # Only a file found in the folder can be loaded, so a name like ..\other.csv is refused.
    path = next((p for p in source_files(source) if p.name == body.file_name), None)
    if path is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, f"'{body.file_name}' is no longer in this folder.")
    if path.stat().st_size > MAX_UPLOAD_BYTES:
        refuse_import(db, analyst, status.HTTP_413_CONTENT_TOO_LARGE, f"'{path.name}' is larger than 50 MB.")
    return load_file(db, analyst, path, path.name)


def get_source(db: Session, source_id: int) -> DataSource:
    source = db.get(DataSource, source_id)
    if source is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Data source not found.")
    return source


def check_name(db: Session, name: str, except_id: int | None = None) -> None:
    query = select(DataSource.source_id).where(func.lower(DataSource.name) == name.lower())
    if any(found != except_id for found in db.scalars(query)):
        raise HTTPException(status.HTTP_409_CONFLICT, f"A data source named '{name}' already exists.")


def folder(path: str) -> Path:
    """The folder on the server. A relative path starts from the project folder."""
    found = PROJECT_ROOT / path
    if not found.is_dir():
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT,
                            f"The folder '{path}' doesn't exist on the server.")
    return found


def source_files(source: DataSource) -> list[Path]:
    extension = EXTENSIONS[source.source_type]
    try:
        return sorted(p for p in folder(source.path).iterdir()
                      if p.is_file() and p.suffix.lower() == extension and not p.name.startswith("~$"))
    except PermissionError:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT,
                            f"The server isn't allowed to read '{source.path}'.") from None

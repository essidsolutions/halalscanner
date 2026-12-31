import csv
import hashlib
import json
from datetime import datetime
from pathlib import Path
from typing import Iterable

from sqlalchemy import select
from sqlalchemy.orm import Session

from .models import ImportReject, ImportRun, Product, ProductObservation
from .barcode import clear_negative
from .rules import evaluate


SYNTHETIC_FIXTURE = [
    {
        "code": "5601312180692",
        "product_name": "Carne de Porco à Portuguesa",
        "product_name_pt": "Carne de Porco à Portuguesa",
        "brands": "Continente",
        "countries_tags": ["en:portugal"],
        "ingredients_text": "carne de porco",
        "ingredients_text_en": "pork",
    },
    {
        "code": "5607047005859",
        "product_name": "Presunto",
        "product_name_pt": "Presunto",
        "brands": "Fixture",
        "countries_tags": ["en:portugal"],
        "ingredients_text": "presunto",
        "ingredients_text_en": "ham",
    },
    {
        "code": "8413178360180",
        "product_name": "Unknown Vidal Fixture",
        "brands": "Vidal",
        "countries_tags": ["en:spain"],
        "ingredients_text": "",
        "ingredients_text_en": "",
    },
]


def read_source(path: Path | None, format_name: str) -> list[dict]:
    if path is None:
        return SYNTHETIC_FIXTURE

    if format_name == "jsonl":
        rows = []
        with path.open("r", encoding="utf-8") as handle:
            for line in handle:
                if line.strip():
                    rows.append(json.loads(line))
        return rows

    if format_name == "csv":
        with path.open("r", encoding="utf-8", newline="") as handle:
            return list(csv.DictReader(handle))

    if format_name == "parquet":
        try:
            import duckdb
        except ImportError as exc:
            raise RuntimeError("DuckDB is required for Parquet imports") from exc
        con = duckdb.connect()
        return con.execute(
            "SELECT * FROM read_parquet(?)",
            [str(path)],
        ).fetchdf().to_dict(orient="records")

    raise ValueError("Unsupported input format")


def checksum_rows(rows: Iterable[dict]) -> str:
    payload = json.dumps(list(rows), sort_keys=True, ensure_ascii=False).encode("utf-8")
    return hashlib.sha256(payload).hexdigest()


def validate_row(row: dict) -> tuple[str | None, str | None]:
    gtin = str(row.get("code") or row.get("gtin") or "").strip()
    if not gtin:
        return None, "missing GTIN"
    if not gtin.isdigit():
        return None, "GTIN must contain digits"
    if not 8 <= len(gtin) <= 14:
        return None, "GTIN length outside 8-14 digits"
    return gtin, None


def import_rows(
    db: Session,
    rows: list[dict],
    source: str = "fixture",
    version: str = "v1",
    dry_run: bool = False,
) -> dict:
    checksum = checksum_rows(rows)
    previous = db.query(ImportRun).filter(
        ImportRun.source == source,
        ImportRun.version == version,
        ImportRun.status.in_(["completed", "dry_run"]),
    ).order_by(ImportRun.id.desc()).first()
    unchanged = previous is not None and previous.checksum == checksum
    if unchanged:
        return {
            "run_id": previous.id,
            "checksum": checksum,
            "distinct_products": previous.distinct_products,
            "accepted_rows": 0,
            "unchanged_rows": previous.distinct_products,
            "changed_rows": 0,
            "rejected_rows": 0,
            "status": "unchanged",
        }
    run = ImportRun(
        source=source,
        version=version,
        checksum=checksum,
        status="dry_run" if dry_run else "running",
    )
    db.add(run)
    db.flush()

    accepted = 0
    rejected = 0
    changed = 0
    distinct_gtins: set[str] = set()

    for index, row in enumerate(rows):
        gtin, error = validate_row(row)
        if error:
            rejected += 1
            if not dry_run:
                db.add(ImportReject(run_id=run.id, source_row=json.dumps(row, ensure_ascii=False), reason=error))
            continue

        assert gtin is not None
        distinct_gtins.add(gtin)
        if dry_run:
            accepted += 1
            continue

        market = "PT" if "portugal" in str(row.get("countries_tags", [])).lower() else None
        product = db.query(Product).filter(
            Product.gtin == gtin,
            Product.market == market,
        ).first()
        if not product:
            product = Product(
                gtin=gtin,
                market=market,
                name=row.get("product_name_pt") or row.get("product_name"),
                brand=row.get("brands"),
            )
            db.add(product)
            db.flush()

        existing = db.query(ProductObservation).filter(
            ProductObservation.product_id == product.id,
            ProductObservation.source == source,
            ProductObservation.source_id == gtin,
            ProductObservation.source_version == version,
        ).first()
        observation_values = {
            "name": row.get("product_name_pt") or row.get("product_name"),
            "brand": row.get("brands"),
            "ingredients_original": row.get("ingredients_text"),
            "ingredients_json": {
                "original": row.get("ingredients_text"),
                "en": row.get("ingredients_text_en"),
                "pt": row.get("ingredients_text_pt"),
                "es": row.get("ingredients_text_es"),
                "fr": row.get("ingredients_text_fr"),
                "de": row.get("ingredients_text_de"),
                "ar": row.get("ingredients_text_ar"),
            },
        }
        if not existing:
            db.add(ProductObservation(
                product_id=product.id,
                source=source,
                source_id=gtin,
                source_version=version,
                **observation_values,
            ))
            changed += 1
        elif (
            existing.name != observation_values["name"]
            or existing.brand != observation_values["brand"]
            or existing.ingredients_original != observation_values["ingredients_original"]
            or existing.ingredients_json != observation_values["ingredients_json"]
        ):
            for key, value in observation_values.items():
                setattr(existing, key, value)
            changed += 1
            clear_negative(gtin)
            for assessment in product.assessments:
                if assessment.review_state == "draft":
                    result = evaluate(
                        text=observation_values["ingredients_original"] or "",
                        barcode=gtin,
                    )
                    assessment.status = result["status"]
                    assessment.reasons_json = result["reasons"]
        accepted += 1

    run.accepted_rows = accepted
    run.rejected_rows = rejected
    run.distinct_products = len(distinct_gtins)
    run.status = "completed" if not dry_run else "dry_run"
    run.finished_at = datetime.utcnow()
    db.commit()

    return {
        "run_id": run.id,
        "checksum": checksum,
        "distinct_products": len(distinct_gtins),
        "accepted_rows": accepted,
        "unchanged_rows": 0,
        "changed_rows": changed,
        "rejected_rows": rejected,
        "status": run.status,
    }

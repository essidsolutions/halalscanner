import os
import sys
import tempfile

sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))

from app.database import Base, engine, SessionLocal
from app import models
from app.importer import import_rows, validate_row


def setup_module():
    fd, path = tempfile.mkstemp(suffix=".db")
    os.close(fd)
    os.environ["DATABASE_URL"] = f"sqlite:///{path}"


def test_validate_gtin_and_malformed_rows():
    assert validate_row({"code": "001234567890"})[0] == "001234567890"
    assert validate_row({"code": "abc"})[1] is not None
    assert validate_row({})[1] == "missing GTIN"


def test_identical_import_is_idempotent():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    rows = [
        {
            "code": "5601312180692",
            "product_name": "Carne de Porco",
            "brands": "Fixture",
            "countries_tags": ["en:portugal"],
            "ingredients_text": "porco",
            "ingredients_text_en": "pork",
        },
    ]
    first = import_rows(db, rows, source="openfoodfacts-fixture", version="v1")
    second = import_rows(db, rows, source="openfoodfacts-fixture", version="v1")
    assert first["accepted_rows"] == 1
    assert second["accepted_rows"] == 0
    assert second["status"] == "unchanged"
    observations = db.query(models.ProductObservation).filter(
        models.ProductObservation.source_id == "5601312180692",
    ).count()
    assert observations == 1
    db.close()


def test_dry_run_quarantines_bad_rows():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    result = import_rows(
        db,
        [{"code": "bad"}, {"code": "001234567890"}],
        dry_run=True,
    )
    assert result["rejected_rows"] == 1
    assert result["accepted_rows"] == 1
    db.close()


def test_changed_formulation_updates_observation_and_unchanged_run_skips():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    first_row = [{
        "code": "5601312180692",
        "product_name": "Fixture",
        "brands": "Brand",
        "countries_tags": ["en:portugal"],
        "ingredients_text": "water",
        "ingredients_text_en": "water",
    }]
    first = import_rows(db, first_row, source="fixture-sync", version="v1")
    repeated = import_rows(db, first_row, source="fixture-sync", version="v1")
    assert repeated["status"] == "unchanged"
    assert repeated["changed_rows"] == 0

    changed_row = [{**first_row[0], "ingredients_text": "pork", "ingredients_text_en": "pork"}]
    changed = import_rows(db, changed_row, source="fixture-sync", version="v1")
    assert changed["changed_rows"] == 1
    observation = db.query(models.ProductObservation).filter(
        models.ProductObservation.source_id == "5601312180692",
    ).one()
    assert observation.ingredients_original == "pork"
    db.close()

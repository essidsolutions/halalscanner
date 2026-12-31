import tempfile
from pathlib import Path

from app.metrics import observe_lookup, observe_provider_error, snapshot, redact_log_line
from backup import create_backup, restore_backup


def test_backup_round_trip_and_corrupt_rejection():
    with tempfile.TemporaryDirectory() as directory:
        root = Path(directory)
        source = root / "database.sql"
        source.write_text("fixture backup", encoding="utf-8")
        archive = root / "backup.sql"
        manifest = create_backup(source, archive, "external-key")
        target = root / "restored.sql"
        restored = restore_backup(archive, root / "backup.manifest.json", target)
        assert restored["restored"].endswith("restored.sql")

        corrupt = root / "corrupt.sql"
        corrupt.write_bytes(b"corrupt")
        try:
            restore_backup(corrupt, root / "backup.manifest.json", root / "bad.sql")
        except ValueError:
            pass
        else:
            raise AssertionError("corrupt archive accepted")


def test_existing_restore_target_rejected():
    with tempfile.TemporaryDirectory() as directory:
        root = Path(directory)
        archive = root / "backup.sql"
        archive.write_text("fixture", encoding="utf-8")
        manifest = root / "backup.manifest.json"
        manifest.write_text('{"sha256":"deadbeef"}', encoding="utf-8")
        target = root / "existing.sql"
        target.write_text("keep", encoding="utf-8")
        try:
            restore_backup(archive, manifest, target)
        except PermissionError:
            pass
        else:
            raise AssertionError("existing target accepted")


def test_metrics_are_bounded_and_redacted():
    observe_lookup(0.05, cache_hit=True)
    observe_provider_error()
    data = snapshot()
    assert data["lookups"] >= 1
    assert "gtin" not in str(data)
    assert "[REDACTED_GTIN]" in redact_log_line("barcode=5601312180692")

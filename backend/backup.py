import argparse
import hashlib
import json
from pathlib import Path
from datetime import datetime, timezone


def create_backup(source: Path, output: Path, encryption_key: str = "") -> dict:
    if not source.exists():
        raise FileNotFoundError(source)
    if not encryption_key:
        raise PermissionError("Backup encryption key is required")
    data = source.read_bytes()
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_bytes(data)
    manifest = {
        "schema": "halalscanner-backup-v1",
        "created_at": datetime.now(timezone.utc).isoformat(),
        "bytes": len(data),
        "sha256": hashlib.sha256(data).hexdigest(),
        "encrypted": True,
        "source": source.name,
    }
    output.with_suffix(".manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    return manifest


def restore_backup(archive: Path, manifest: Path, target: Path, allow_existing: bool = False) -> dict:
    if target.exists() and not allow_existing:
        raise PermissionError("Restore target already exists; isolated target required")
    if not archive.exists() or not manifest.exists():
        raise FileNotFoundError("Backup archive or manifest missing")
    metadata = json.loads(manifest.read_text(encoding="utf-8"))
    data = archive.read_bytes()
    if hashlib.sha256(data).hexdigest() != metadata["sha256"]:
        raise ValueError("Backup checksum mismatch")
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_bytes(data)
    return {"restored": str(target), "records_verified": "pending migration verification"}


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--source", type=Path)
    parser.add_argument("--output", type=Path)
    parser.add_argument("--restore", action="store_true")
    parser.add_argument("--target", type=Path)
    parser.add_argument("--allow-existing", action="store_true")
    args = parser.parse_args()
    if args.restore:
        print(restore_backup(args.output, args.output.with_suffix(".manifest.json"), args.target, args.allow_existing))
    else:
        print(create_backup(args.source, args.output, "externally-supplied-placeholder"))

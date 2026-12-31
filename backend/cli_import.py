import argparse
from pathlib import Path

from app.database import SessionLocal
from app.database import Base, engine
from app.importer import import_rows, read_source


def main() -> None:
    parser = argparse.ArgumentParser(description="HalalScanner bounded product import")
    parser.add_argument("--path", type=Path)
    parser.add_argument("--format", choices=["csv", "jsonl", "parquet"], default="jsonl")
    parser.add_argument("--source", default="fixture")
    parser.add_argument("--version", default="v1")
    parser.add_argument("--mode", choices=["sample", "dry-run", "batch", "resume"], default="sample")
    parser.add_argument("--batch-size", type=int, default=100)
    args = parser.parse_args()

    rows = read_source(args.path, args.format)
    if args.mode == "resume":
        args.mode = "batch"
    if args.mode == "sample" and args.path is not None:
        rows = rows[: args.batch_size]

    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        result = import_rows(
            db,
            rows,
            source=args.source,
            version=args.version,
            dry_run=args.mode == "dry-run",
        )
        print(result)
    finally:
        db.close()


if __name__ == "__main__":
    main()

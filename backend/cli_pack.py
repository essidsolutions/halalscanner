import argparse
import hashlib
import json
import sqlite3
from datetime import datetime, timezone
from pathlib import Path


DEFAULT_ROWS = [
    {
        "gtin": "5601312180692",
        "name": "Carne de Porco à Portuguesa",
        "brand": "Continente",
        "ingredients": "porco",
        "status": "haram",
        "rule_version": "W005-v1",
    },
    {
        "gtin": "5607047005859",
        "name": "Presunto",
        "brand": "Fixture",
        "ingredients": "presunto",
        "status": "haram",
        "rule_version": "W005-v1",
    },
    {
        "gtin": "8413178360180",
        "name": "Unknown Vidal Fixture",
        "brand": "Vidal",
        "ingredients": "",
        "status": "review",
        "rule_version": "W005-v1",
    },
]


def build_package(output: Path, market: str = "PT") -> dict:
    output.parent.mkdir(parents=True, exist_ok=True)
    if output.exists():
        output.unlink()

    connection = sqlite3.connect(output)
    connection.executescript(
        """
        CREATE TABLE product_package (
            gtin TEXT PRIMARY KEY,
            name TEXT,
            brand TEXT,
            ingredients TEXT,
            status TEXT NOT NULL,
            rule_version TEXT NOT NULL,
            evidence_state TEXT NOT NULL DEFAULT 'reviewed'
        );
        CREATE INDEX idx_product_package_gtin ON product_package(gtin);
        """
    )
    connection.executemany(
        """
        INSERT INTO product_package
        (gtin, name, brand, ingredients, status, rule_version)
        VALUES (?, ?, ?, ?, ?, ?)
        """,
        [
            (
                row["gtin"],
                row["name"],
                row["brand"],
                row["ingredients"],
                row["status"],
                row["rule_version"],
            )
            for row in DEFAULT_ROWS
        ],
    )
    connection.commit()
    connection.close()

    checksum = hashlib.sha256(output.read_bytes()).hexdigest()
    manifest = {
        "schema": "halalscanner-offline-v1",
        "market": market,
        "rule_version": "W005-v1",
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "record_count": len(DEFAULT_ROWS),
        "bytes": output.stat().st_size,
        "sha256": checksum,
        "license": "Local synthetic fixture; not Redistributable",
    }
    manifest_path = output.with_suffix(".manifest.json")
    manifest_path.write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    return manifest


def main() -> None:
    parser = argparse.ArgumentParser(description="Build a local HalalScanner offline package")
    parser.add_argument("--market", default="PT")
    parser.add_argument("--output", type=Path, default=Path("packages/PT/halalscanner-pt.sqlite"))
    args = parser.parse_args()
    print(build_package(args.output, args.market))


if __name__ == "__main__":
    main()

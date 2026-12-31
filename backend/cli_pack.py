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

MARKETS = ("PT", "ES", "FR", "DE", "GB", "BE", "NL")


def build_package(output: Path, market: str = "PT", previous: dict | None = None) -> dict:
    market = market.upper()
    if market not in MARKETS:
        raise ValueError(f"Unsupported market: {market}")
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
        "package_version": "v1",
        "compatibility": "halalscanner-offline-v1",
        "attribution": ["Open Food Facts (fixture)", "HalalScanner shared rules"],
        "revocations": [],
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "record_count": len(DEFAULT_ROWS),
        "bytes": output.stat().st_size,
        "sha256": checksum,
        "license": "Local synthetic fixture; not redistributable",
    }
    manifest_path = output.with_suffix(".manifest.json")
    manifest_path.write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    return manifest


def verify_package(package: Path, manifest: dict) -> bool:
    if not package.exists():
        return False
    actual = hashlib.sha256(package.read_bytes()).hexdigest()
    if actual != manifest.get("sha256"):
        return False
    try:
        connection = sqlite3.connect(f"file:{package}?mode=ro", uri=True)
        count = connection.execute("SELECT COUNT(*) FROM product_package").fetchone()[0]
        connection.close()
        return count == manifest.get("record_count")
    except sqlite3.DatabaseError:
        return False


def build_delta(output: Path, prior_manifest: dict, market: str = "PT") -> dict:
    full = build_package(output, market)
    prior_market = prior_manifest.get("market")
    changed = {
        "schema": "halalscanner-offline-delta-v1",
        "market": market,
        "from": prior_market,
        "package_version": "v1",
        "record_count": full["record_count"],
        "sha256": full["sha256"],
    }
    delta_path = output.with_suffix(".delta.json")
    delta_path.write_text(json.dumps(changed, indent=2), encoding="utf-8")
    return changed


def main() -> None:
    parser = argparse.ArgumentParser(description="Build a local HalalScanner offline package")
    parser.add_argument("--market", choices=list(MARKETS), default="PT")
    parser.add_argument("--output", type=Path, default=Path("packages/PT/halalscanner-pt.sqlite"))
    args = parser.parse_args()
    print(build_package(args.output, args.market))


if __name__ == "__main__":
    main()

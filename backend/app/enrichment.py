from __future__ import annotations

import csv
import json
from datetime import date
from pathlib import Path
from typing import Iterable


RETAILERS = ("continente", "pingo doce", "lidl", "auchan", "aldi", "mercadona")


def _get(row: dict, *names: str) -> str:
    for name in names:
        if name in row and row[name] not in (None, ""):
            return str(row[name]).strip()
    return ""


def preview_feed(rows: Iterable[dict], source: str) -> dict:
    accepted = []
    rejected = []
    seen = set()
    source_lower = source.lower()
    authorized = source_lower in RETAILERS
    for index, row in enumerate(rows):
        gtin = _get(row, "gtin", "ean", "code")
        rights = _get(row, "rights", "authorized", "license")
        market = _get(row, "market", "country", "countries_tags").upper()
        observation_date = _get(row, "observation_date", "observed_at")
        name = _get(row, "name", "product_name", "title")
        ingredients = _get(row, "ingredients", "ingredients_original", "ingredients_text")
        if not gtin.isdigit() or not 8 <= len(gtin) <= 14:
            rejected.append({"row": index, "reason": "invalid GTIN"})
        elif rights.lower() not in {"authorized", "licensed", "yes", "true", "1"} or not authorized:
            rejected.append({"row": index, "reason": "explicit rights absent"})
        elif not market:
            rejected.append({"row": index, "reason": "market absent"})
        elif gtin in seen:
            rejected.append({"row": index, "reason": "duplicate GTIN"})
        else:
            seen.add(gtin)
            accepted.append({
                "gtin": gtin,
                "market": market,
                "name": name,
                "ingredients": ingredients,
                "source": source,
                "rights": rights,
                "observation_date": observation_date,
                "provenance": "authorized feed",
                "review_required": not ingredients,
            })
    return {
        "accepted": accepted,
        "rejected": rejected,
        "net_new_identities": len(accepted),
        "complete_ingredient_lists": sum(bool(item["ingredients"]) for item in accepted),
    }


def read_feed(path: Path, format_name: str) -> list[dict]:
    if format_name == "csv":
        with path.open("r", encoding="utf-8", newline="") as handle:
            return list(csv.DictReader(handle))
    if format_name == "json":
        with path.open("r", encoding="utf-8") as handle:
            data = json.load(handle)
            if isinstance(data, dict):
                return data.get("products", [])
            return data
    raise ValueError("Unsupported feed format")

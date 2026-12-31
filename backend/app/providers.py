from __future__ import annotations

import os
from typing import Callable, Iterable

import httpx


FIXTURE_PRODUCTS = {
    "012345678905": {
        "name": "Fixture Food",
        "brand": "Fixture Brand",
        "ingredients": "water, salt",
        "scope": "food",
    },
}


def provider_enabled() -> bool:
    return os.getenv("HALALSCANNER_UPCITEMDB_ENABLED", "").strip().lower() in {"1", "true", "yes"}


def lookup_upcitemdb(
    gtin: str,
    get: Callable[..., httpx.Response] | None = None,
) -> dict:
    if not provider_enabled():
        return {
            "provider": "upcitemdb",
            "status": "disabled",
            "observations": [],
        }
    token = os.getenv("UPCITEMDB_API_KEY", "").strip()
    if not token:
        return {
            "provider": "upcitemdb",
            "status": "quarantined",
            "observations": [],
            "reason": "Provider enabled without a key",
        }
    request = get or httpx.get
    try:
        response = request(
            f"https://api.upcitemdb.com/prod/trial/lookup?upc={gtin}",
            headers={"Accept": "application/json", "x-api-key": token},
            timeout=4.0,
        )
    except (httpx.TimeoutException, httpx.HTTPError):
        return {
            "provider": "upcitemdb",
            "status": "outage",
            "observations": [],
        }
    if response.status_code == 429:
        return {
            "provider": "upcitemdb",
            "status": "rate_limited",
            "observations": [],
        }
    if response.status_code != 200:
        return {
            "provider": "upcitemdb",
            "status": "error",
            "observations": [],
        }
    observations = []
    seen_names = set()
    for item in response.json().get("items", []):
        returned_gtin = str(item.get("upc") or item.get("ean") or "")
        if returned_gtin != gtin:
            continue
        name = item.get("title") or "Unknown product"
        duplicate_key = (returned_gtin, name)
        if duplicate_key in seen_names:
            continue
        seen_names.add(duplicate_key)
        observations.append({
            "gtin": returned_gtin,
            "name": name,
            "brand": item.get("brand"),
            "ingredients": "",
            "scope": "food",
            "identity_only": True,
        })
    return {
        "provider": "upcitemdb",
        "status": "ok",
        "observations": observations,
    }


def lookup_fixture(gtin: str) -> dict:
    item = FIXTURE_PRODUCTS.get(gtin)
    return {
        "provider": "fixture",
        "status": "ok" if item else "not_found",
        "observations": [{
            "gtin": gtin,
            **item,
            "identity_only": False,
        }] if item else [],
    }

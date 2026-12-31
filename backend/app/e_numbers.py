import json
from pathlib import Path


REGISTRY_PATH = Path(__file__).resolve().parents[2] / "shared" / "e_numbers.json"


def load_registry() -> list[dict]:
    with REGISTRY_PATH.open("r", encoding="utf-8") as handle:
        return json.load(handle)


def lookup_e_number(value: str) -> dict | None:
    normalized = value.strip().upper().replace(" ", "")
    if normalized.startswith("INS"):
        normalized = "E" + normalized[3:]
    for entry in load_registry():
        if normalized == entry["code"]:
            return entry
    return None

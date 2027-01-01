from __future__ import annotations

import json
import re
import unicodedata
from pathlib import Path


RULES_PATH = Path(__file__).resolve().parents[2] / "shared" / "rules.v1.json"


def load_rules() -> dict:
    with RULES_PATH.open("r", encoding="utf-8") as handle:
        return json.load(handle)


def normalize(text: str) -> str:
    text = unicodedata.normalize("NFKD", text.lower())
    text = "".join(character for character in text if not unicodedata.combining(character))
    return re.sub(r"[^a-z0-9\u0600-\u06ff]+", " ", text).strip()


def evaluate(text: str, barcode: str | None = None, rules: dict | None = None) -> dict:
    rule_set = rules or load_rules()
    normalized = normalize(text)

    for product in rule_set["exact_haram_products"]:
        if barcode and barcode == product["barcode"]:
            return {
                "status": "haram",
                "rule_version": rule_set["rule_version"],
                "rule_ids": [product["canonical_id"]],
                "matched_terms": [product["name"]],
                "certainty": "verified",
                "reason": "Explicit verified pork product",
            }
        if any(normalize(alias) in normalized for alias in product["aliases"]):
            return {
                "status": "haram",
                "rule_version": rule_set["rule_version"],
                "rule_ids": [product["canonical_id"]],
                "matched_terms": [term for term in product["aliases"] if normalize(term) in normalized],
                "certainty": "verified",
                "reason": "Explicit verified pork product name",
            }

    plain_water_terms = [
        "plain water", "drinking water", "mineral water", "spring water",
        "sparkling water", "carbonated water", "eau", "agua", "wasser", "ماء",
    ]
    review_match = any(
        normalize(term) in normalized
        for rule in rule_set["review_terms"]
        for term in rule["terms"]
    )
    if (
        any(normalize(term) in normalized for term in plain_water_terms)
        and not review_match
    ):
        return {
            "status": "halal",
            "rule_version": rule_set["rule_version"],
            "rule_ids": ["SAFE-PLAIN-WATER"],
            "matched_terms": ["water"],
            "certainty": "high",
            "reason": "Plain water without haram or ambiguous additives",
        }

    negated = any(normalize(phrase) in normalized for phrase in rule_set["negation_phrases"])
    if negated:
        return {
            "status": "doubtful",
            "rule_version": rule_set["rule_version"],
            "rule_ids": ["NEGATION-ONLY"],
            "matched_terms": [],
            "certainty": "review",
            "reason": "Negative-label text requires confirmation of the complete ingredient statement",
        }

    for rule in rule_set["haram_terms"]:
        matched = [term for term in rule["terms"] if normalize(term) in normalized]
        if matched:
            return {
                "status": "haram",
                "rule_version": rule_set["rule_version"],
                "rule_ids": [rule["canonical_id"]],
                "matched_terms": matched,
                "certainty": "high",
                "reason": "Explicit haram ingredient term",
            }

    for rule in rule_set["review_terms"]:
        matched = [term for term in rule["terms"] if normalize(term) in normalized]
        if matched:
            return {
                "status": "doubtful",
                "rule_version": rule_set["rule_version"],
                "rule_ids": [rule["canonical_id"]],
                "matched_terms": matched,
                "certainty": "review",
                "reason": "Ingredient source or origin requires verification",
            }

    if not normalized:
        return {
            "status": "unknown",
            "rule_version": rule_set["rule_version"],
            "rule_ids": [],
            "matched_terms": [],
            "certainty": "review",
            "reason": "Complete ingredient evidence unavailable",
        }

    return {
        "status": "doubtful",
        "rule_version": rule_set["rule_version"],
        "rule_ids": ["NO-VERIFIED-POSITIVE-EVIDENCE"],
        "matched_terms": [],
        "certainty": "review",
        "reason": "No explicit verified Halal match; certification or source evidence is required",
    }

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))

from app.enrichment import preview_feed


def test_authorized_enrichment_preview():
    result = preview_feed([{
        "gtin": "5601312180692",
        "name": "Fixture pork",
        "market": "PT",
        "ingredients": "porco",
        "rights": "authorized",
    }], "Continente")
    assert result["net_new_identities"] == 1
    assert result["accepted"][0]["provenance"] == "authorized feed"


def test_enrichment_rejects_missing_rights_malformed_and_duplicate():
    rows = [
        {"gtin": "bad", "market": "PT", "rights": "authorized"},
        {"gtin": "5601312180692", "market": "PT"},
        {"gtin": "5607047005959", "market": "PT", "rights": "authorized"},
        {"gtin": "5607047005959", "market": "PT", "rights": "authorized"},
    ]
    result = preview_feed(rows, "Lidl")
    assert len(result["rejected"]) == 3
    assert len(result["accepted"]) == 1


def test_unreviewed_name_only_feed_is_queued():
    result = preview_feed([{
        "gtin": "5607047005959",
        "name": "Presunto",
        "market": "PT",
        "rights": "licensed",
    }], "Pingo Doce")
    assert result["accepted"][0]["review_required"] is True

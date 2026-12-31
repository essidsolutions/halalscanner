import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))

from app.providers import lookup_fixture, lookup_upcitemdb


def test_fixture_requires_exact_gtin():
    assert lookup_fixture("012345678905")["observations"][0]["gtin"] == "012345678905"
    assert lookup_fixture("012345678906")["observations"] == []


def test_upcitemdb_defaults_disabled(monkeypatch):
    monkeypatch.delenv("HALALSCANNER_UPCITEMDB_ENABLED", raising=False)
    result = lookup_upcitemdb("012345678905")
    assert result["status"] == "disabled"
    assert result["observations"] == []


def test_upcitemdb_filters_wrong_gtin_and_duplicates(monkeypatch):
    monkeypatch.setenv("HALALSCANNER_UPCITEMDB_ENABLED", "true")
    monkeypatch.setenv("UPCITEMDB_API_KEY", "test-key")

    class Response:
        status_code = 200

        def json(self):
            return {"items": [
                {"upc": "012345678905", "title": "Food"},
                {"upc": "012345678905", "title": "Food"},
                {"upc": "999999999999", "title": "Wrong"},
            ]}

    result = lookup_upcitemdb("012345678905", get=lambda *args, **kwargs: Response())
    assert len(result["observations"]) == 1
    assert all(item["gtin"] == "012345678905" for item in result["observations"])

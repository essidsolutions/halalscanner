import sys
import os

sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))

from app.barcode import normalize_gtin, valid_gtin, cache_negative, get_negative


def test_valid_gtin_and_leading_zero():
    assert valid_gtin("5601312180692")
    assert valid_gtin("012345678905")
    assert normalize_gtin("012345678905") == "0012345678905"


def test_invalid_gtin_rejected():
    assert not valid_gtin("5601312180693")
    assert not valid_gtin("abc")
    assert not valid_gtin("123")


def test_negative_cache():
    cache_negative("8413178360180", {
        "gtin": "8413178360180",
        "status": "not_found",
    })
    assert get_negative("8413178360180")["status"] == "not_found"

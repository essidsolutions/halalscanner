import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))

from app.e_numbers import lookup_e_number


def test_e471_and_ins471_lookup():
    assert lookup_e_number("E471")["status"] == "doubtful"
    assert lookup_e_number("INS471")["status"] == "doubtful"


def test_e542_lookup():
    assert lookup_e_number("E542")["status"] == "haram"


def test_unknown_additive():
    assert lookup_e_number("E9999") is None

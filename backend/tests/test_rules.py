import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))

from app.rules import evaluate


def test_server_exact_pork_barcode():
    result = evaluate('', '5601312180692')
    assert result['status'] == 'haram'


def test_server_multilingual_terms():
    for text in ('porco', 'porc', 'Schweinefleisch', 'cerdo', 'خنزير'):
        assert evaluate(text)['status'] == 'haram'


def test_server_negation_and_review_terms():
    assert evaluate('pork-free')['status'] == 'doubtful'
    assert evaluate('E471')['status'] == 'doubtful'
    assert evaluate('')['status'] == 'unknown'


def test_server_plain_water_is_halal():
    assert evaluate('plain water')['status'] == 'halal'
    assert evaluate('mineral water')['status'] == 'halal'

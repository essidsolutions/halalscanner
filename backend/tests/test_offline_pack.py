import sqlite3
import tempfile
from pathlib import Path
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))

from cli_pack import build_package, build_delta, verify_package, MARKETS



def test_build_and_verify_offline_package():
    with tempfile.TemporaryDirectory() as directory:
        output = Path(directory) / "pt.sqlite"
        manifest = build_package(output, "PT")
        assert manifest["record_count"] == 3
        assert manifest["market"] == "PT"

        connection = sqlite3.connect(output)
        pork = connection.execute(
            "SELECT gtin, status FROM product_package WHERE gtin = ?",
            ("5601312180692",),
        ).fetchone()
        connection.close()
        assert pork == ("5601312180692", "haram")
        assert verify_package(output, manifest) is True


def test_parameterized_markets_and_delta():
    with tempfile.TemporaryDirectory() as directory:
        directory = Path(directory)
        manifests = []
        for market in MARKETS:
            output = directory / f"{market.lower()}.sqlite"
            manifest = build_package(output, market)
            manifests.append(manifest)
            assert manifest["market"] == market
            assert manifest["compatibility"] == "halalscanner-offline-v1"
            assert verify_package(output, manifest) is True

        delta = build_delta(
            directory / "pt-v2.sqlite",
            manifests[0],
            "PT",
        )
        assert delta["schema"] == "halalscanner-offline-delta-v1"

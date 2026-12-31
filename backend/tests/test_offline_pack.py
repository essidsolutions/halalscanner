import sqlite3
import tempfile
from pathlib import Path
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))

from cli_pack import build_package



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

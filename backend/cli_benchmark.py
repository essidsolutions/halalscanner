import argparse
import csv
import json
from pathlib import Path


def main() -> None:
    parser = argparse.ArgumentParser(description="HalalScanner coverage benchmark fixture")
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    report = {
        "valid_scans": 0,
        "exact_identity_hits": 0,
        "usable_ingredient_lists": 0,
        "false_green": "unmeasured",
        "ground_truth": "unmeasured",
    }
    if args.output:
        args.output.parent.mkdir(parents=True, exist_ok=True)
        with args.output.open("w", encoding="utf-8", newline="") as handle:
            writer = csv.DictWriter(handle, fieldnames=list(report))
            writer.writeheader()
            writer.writerow(report)
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()

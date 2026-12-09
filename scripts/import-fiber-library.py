"""Build the public Fiber reference library from a user-supplied API response.

Usage: python scripts/import-fiber-library.py path/to/data-fiber.txt
Only approved descriptive fields are exported. Internal IDs and configuration
codes are excluded, including explicit IDs/codes embedded in display names.
Raw source files should remain outside the published website.
"""

import argparse
import json
import math
from pathlib import Path
import re


INTERNAL_NAME = re.compile(
    r"(?<![A-Za-z0-9])(?:N?F\d+T\d+P\d+(?:_(?:CDN|DN|D|O)\d+)*"
    r"|DN\d+[A-Za-z0-9]*(?:_(?:CDN|DN|D|O)\d+)*|ID\s*[:_-]?\s*\d+)(?![A-Za-z0-9])",
    re.IGNORECASE,
)


def public_name(value):
    if not isinstance(value, str) or not value.strip():
        raise ValueError("Missing Fiber name")
    value = INTERNAL_NAME.sub("", value)
    value = re.sub(r"^NL[_\s-]+", "", value, flags=re.IGNORECASE).strip(" _-–—")
    value = re.sub(r"_\s+_?", " ", value)
    parts = [part.strip(" -–—") for part in re.split(r"\s+[-–—]\s+", value)]
    return re.sub(r"\s+", " ", " - ".join(part for part in parts if part)).strip() or "Cấu hình Fiber"


def speed(value):
    if value is None:
        return None
    if isinstance(value, bool) or not isinstance(value, (int, float)) or not math.isfinite(value) or value < 0:
        raise ValueError("Invalid source speed")
    return value


def build(response):
    if str(response.get("error")) != "200" or not isinstance(response.get("data"), list) or not response["data"]:
        raise ValueError("Invalid Fiber response")
    records, seen = [], set()
    for row in response["data"]:
        ip = row.get("iptinh")
        if ip not in (None, 0, 1):
            raise ValueError("Invalid IP flag")
        technology = row.get("congnghe")
        if technology is not None and not isinstance(technology, str):
            raise ValueError("Invalid technology")
        record = {
            "name": public_name(row["thuonghieu"]),
            "download": speed(row.get("tocdo_down")),
            "upload": speed(row.get("tocdo_up")),
            "referenceSpeed": speed(row.get("tocdothuc")),
            "ipType": "unknown" if ip is None else "static" if ip == 1 else "dynamic",
            "technology": technology.strip() or None if technology is not None else None,
        }
        key = json.dumps(record, ensure_ascii=False, sort_keys=True)
        if key not in seen:
            records.append(record)
            seen.add(key)
    return {"sourceRecordCount": len(response["data"]), "records": records}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("--output", type=Path, default=Path(__file__).resolve().parents[1] / "tracuufiber/data.json")
    args = parser.parse_args()
    catalog = build(json.loads(args.source.read_text(encoding="utf-8-sig")))
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(catalog, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"Exported {len(catalog['records'])} distinct public configurations from {catalog['sourceRecordCount']} source records")


if __name__ == "__main__":
    main()

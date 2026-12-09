"""Remove internal source identifiers from the browser catalog before publishing.

After rebuilding data, run in order: import-addresses.py, import-address-codes.py,
import-address-streets.py, then this script. Keep the original source responses
outside the published website; they are needed only for offline joins.
Public administrative codes required for historical lookup and pricing remain.
"""

import argparse
import json
from pathlib import Path


def redact(catalog):
    catalog.pop("sourceCodesSource", None)
    catalog.pop("streetSources", None)
    for record in catalog["records"]:
        record.pop("sourceCodes", None)
        for street in record.get("streets", []):
            street.pop("streetId", None)
            street.pop("wardId", None)
    return catalog


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--catalog", type=Path, default=Path(__file__).resolve().parents[1] / "address-data.js")
    args = parser.parse_args()
    original = args.catalog.read_text(encoding="utf-8")
    header, payload = original.split("window.KDOL_ADDRESSES = Object.freeze(", 1)
    catalog = redact(json.loads(payload.rsplit(");", 1)[0]))
    header = "\n".join(line for line in header.splitlines() if not line.startswith(("// sourceCodes ", "// streets ")))
    header += "\n"
    note = "// Public street data omits internal identifiers; run scripts/redact-address-internal.py after imports.\n"
    if note not in header:
        header += note
    output = header + "window.KDOL_ADDRESSES = Object.freeze(" + json.dumps(catalog, ensure_ascii=False, separators=(",", ":")) + ");\n"
    temporary = args.catalog.with_suffix(".js.tmp")
    temporary.write_text(output, encoding="utf-8")
    temporary.replace(args.catalog)
    print("Removed internal ward and street identifiers from browser catalog")


if __name__ == "__main__":
    main()

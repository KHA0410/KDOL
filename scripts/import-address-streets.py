"""Add supplied street responses to wards using source-system PHUONG_ID.

Run after importing ward source IDs:
    python scripts/import-address-streets.py "p vung tau.txt" "p hoa hung.txt"

Each input replaces the street list for its ward. Other wards are preserved.
Street names, notes and source groups are retained without inferring boundaries.
Offline import only: finish with redact-address-internal.py before publishing.
"""

import argparse
import json
from pathlib import Path
import re


def identifier(value):
    value = str(value)
    if not re.fullmatch(r"[0-9]+", value) or int(value) <= 0:
        raise ValueError("Invalid street or ward ID")
    return value


def enrich(records, sources):
    wards = {}
    for record in records:
        ward_id = record.get("sourceCodes", {}).get("phuong_id")
        if ward_id:
            if ward_id in wards:
                raise ValueError("Duplicate ward source ID in catalog")
            wards[ward_id] = record
    updates = {}
    provenance = []
    for filename, response in sources:
        data = response.get("data")
        if str(response.get("error")) != "200" or not isinstance(data, dict):
            raise ValueError(f"Invalid response: {filename}")
        streets, seen, ward_ids = [], set(), set()
        for group in ("dsPho", "dsKhu", "dsAp"):
            rows = data.get(group, [])
            if not isinstance(rows, list):
                raise ValueError(f"Invalid street list: {filename}")
            for row in rows:
                ward_id, street_id = identifier(row["PHUONG_ID"]), identifier(row["PHO_ID"])
                if ward_id not in wards or street_id in seen:
                    raise ValueError(f"Unknown ward or duplicate street ID: {filename}")
                name, note = row["TEN_PHO"], row.get("TEN_PHO_MORONG")
                if not isinstance(name, str) or not name.strip() or (note is not None and not isinstance(note, str)):
                    raise ValueError(f"Invalid street name or note: {filename}")
                seen.add(street_id)
                ward_ids.add(ward_id)
                streets.append({"streetId": street_id, "wardId": ward_id, "streetName": name, "note": note or "", "sourceGroup": group})
        if len(ward_ids) != 1:
            raise ValueError(f"Expected one ward per input: {filename}")
        ward_id = next(iter(ward_ids))
        if ward_id in updates:
            raise ValueError("Multiple input files for the same ward")
        updates[ward_id] = streets
        provenance.append({"file": filename, "wardId": ward_id, "count": len(streets)})
    for ward_id, streets in updates.items():
        wards[ward_id]["streets"] = streets
    return provenance


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("sources", type=Path, nargs="+")
    parser.add_argument("--catalog", type=Path, default=Path(__file__).resolve().parents[1] / "address-data.js")
    args = parser.parse_args()
    original = args.catalog.read_text(encoding="utf-8")
    header, payload = original.split("window.KDOL_ADDRESSES = Object.freeze(", 1)
    catalog = json.loads(payload.rsplit(");", 1)[0])
    provenance = enrich(catalog["records"], [(path.name, json.loads(path.read_text(encoding="utf-8-sig"))) for path in args.sources])
    replaced = {row["wardId"] for row in provenance}
    catalog["streetSources"] = [row for row in catalog.get("streetSources", []) if row["wardId"] not in replaced] + provenance
    note = "// streets retains supplied street IDs, source groups and range notes; import via scripts/import-address-streets.py.\n"
    if note not in header:
        header += note
    output = header + "window.KDOL_ADDRESSES = Object.freeze(" + json.dumps(catalog, ensure_ascii=False, separators=(",", ":")) + ");\n"
    temporary = args.catalog.with_suffix(".js.tmp")
    temporary.write_text(output, encoding="utf-8")
    temporary.replace(args.catalog)
    print(f"Imported {sum(row['count'] for row in provenance)} streets into {len(provenance)} wards")


if __name__ == "__main__":
    main()

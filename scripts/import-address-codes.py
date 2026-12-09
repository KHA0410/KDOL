"""Enrich the existing catalog with IDs from the supplied JSON responses.

Run after import-addresses.py when rebuilding the workbook catalog:
    python scripts/import-address-codes.py tinh.txt phuongmoitheotinh.txt

Source IDs stay separate from workbook and official administrative codes.
No output is written unless every supplied ward has one distinct destination.
Offline import only: finish the import pipeline with redact-address-internal.py
before publishing the catalog to the static website.
"""

import argparse
import json
from pathlib import Path
import re
import unicodedata


def normalize(value):
    value = unicodedata.normalize("NFD", value.casefold().replace("đ", "d"))
    return " ".join("".join(c for c in value if not unicodedata.combining(c)).split())


def province_name(value):
    return re.sub(r"^(?:thanh pho|tinh|tp)\s+", "", normalize(value))


def read_response(path):
    response = json.loads(path.read_text(encoding="utf-8-sig"))
    if str(response.get("error")) != "200" or not isinstance(response.get("data"), list):
        raise ValueError(f"Invalid source response: {path.name}")
    return response["data"]


def enrich(records, provinces, wards):
    province_index = {str(row["tinh_id"]): row for row in provinces}
    if len(province_index) != len(provinces) or not wards:
        raise ValueError("Duplicate provinces or empty ward response")
    targets = {}
    for row in records:
        key = (province_name(row["provinceName"]), normalize(row["wardName"]))
        targets.setdefault(key, []).append(row)

    updates, destinations = [], set()
    seen_codes = {key: set() for key in ("ma_phuong", "phuong_id", "phuong_id_neo")}
    for ward in wards:
        if ward.get("actived") != 1:
            raise ValueError("Ward response contains an inactive ward")
        codes = {key: str(ward[key]).strip() for key in ("tinh_id", "ma_phuong", "phuong_id", "phuong_id_neo")}
        if not re.fullmatch(r"[A-Za-z]+[0-9]+", codes["ma_phuong"]) or any(
            not re.fullmatch(r"[0-9]+", codes[key])
            for key in ("tinh_id", "phuong_id", "phuong_id_neo")
        ):
            raise ValueError("Invalid source identifier")
        province = province_index.get(codes["tinh_id"])
        if province is None:
            raise ValueError("Ward references an unknown source province")
        key = (province_name(province["tentinh"]), normalize(ward["ten_phuong"]))
        candidates = targets.get(key, [])
        if len(candidates) > 1:
            # Thanh An and Thạnh An are different places despite sharing a
            # normalized spelling. Never select the first ambiguous match.
            exact_name = unicodedata.normalize("NFC", ward["ten_phuong"]).casefold()
            candidates = [row for row in candidates if unicodedata.normalize("NFC", row["wardName"]).casefold() == exact_name]
        if len(candidates) != 1 or candidates[0]["wardCode"] in destinations:
            raise ValueError(f"Unmatched, ambiguous or duplicate ward: {ward['ten_phuong']!a}")
        for field, seen in seen_codes.items():
            if codes[field] in seen:
                raise ValueError(f"Duplicate source identifier: {field}")
            seen.add(codes[field])
        destinations.add(candidates[0]["wardCode"])
        updates.append((candidates[0], codes))
    for target, codes in updates:
        target["sourceCodes"] = codes
    return len(updates)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("provinces", type=Path)
    parser.add_argument("wards", type=Path)
    parser.add_argument("--catalog", type=Path, default=Path(__file__).resolve().parents[1] / "address-data.js")
    args = parser.parse_args()
    original = args.catalog.read_text(encoding="utf-8")
    header, payload = original.split("window.KDOL_ADDRESSES = Object.freeze(", 1)
    catalog = json.loads(payload.rsplit(");", 1)[0])
    count = enrich(catalog["records"], read_response(args.provinces), read_response(args.wards))
    catalog["sourceCodesSource"] = {"provinces": args.provinces.name, "wards": args.wards.name, "count": count}
    note = "// sourceCodes contains separate source-system IDs from scripts/import-address-codes.py.\n"
    if note not in header:
        header += note
    output = header + "window.KDOL_ADDRESSES = Object.freeze(" + json.dumps(catalog, ensure_ascii=False, separators=(",", ":")) + ");\n"
    temporary = args.catalog.with_suffix(".js.tmp")
    temporary.write_text(output, encoding="utf-8")
    temporary.replace(args.catalog)
    print(f"Enriched {count} addresses in {args.catalog.name}")


if __name__ == "__main__":
    main()

"""Validation checks for street imports; run directly with Python."""

import copy
import importlib.util
from pathlib import Path
import unittest

spec = importlib.util.spec_from_file_location("address_streets", Path(__file__).resolve().parents[1] / "scripts/import-address-streets.py")
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)


class StreetImportTests(unittest.TestCase):
    def setUp(self):
        self.records = [{"wardCode": "old", "sourceCodes": {"phuong_id": "16421"}}]
        self.response = {"error": "200", "data": {"dsPho": [
            {"PHO_ID": 101, "PHUONG_ID": 16421, "TEN_PHO": "Đường A", "TEN_PHO_MORONG": "số chẵn: 2 đến 10"},
            {"PHO_ID": 102, "PHUONG_ID": 16421, "TEN_PHO": "Đường A", "TEN_PHO_MORONG": None},
        ], "dsKhu": [], "dsAp": []}}

    def test_keeps_namesake_streets_and_notes_and_reimport_is_idempotent(self):
        metadata = module.enrich(self.records, [("source.txt", self.response)])
        streets = copy.deepcopy(self.records[0]["streets"])
        self.assertEqual(metadata, [{"file": "source.txt", "wardId": "16421", "count": 2}])
        self.assertEqual(streets[0]["note"], "số chẵn: 2 đến 10")
        self.assertEqual(streets[1]["streetId"], "102")
        module.enrich(self.records, [("source.txt", self.response)])
        self.assertEqual(self.records[0]["streets"], streets)

    def test_rejects_invalid_sources_without_partial_updates(self):
        for failure in ["unknown_ward", "duplicate_id", "invalid_id", "missing_name", "failed_response", "duplicate_file"]:
            with self.subTest(failure=failure):
                response = copy.deepcopy(self.response)
                last = response["data"]["dsPho"][-1]
                if failure == "unknown_ward":
                    last["PHUONG_ID"] = 999
                elif failure == "duplicate_id":
                    last["PHO_ID"] = 101
                elif failure == "invalid_id":
                    last["PHO_ID"] = None
                elif failure == "missing_name":
                    last["TEN_PHO"] = ""
                elif failure == "failed_response":
                    response["error"] = "500"
                sources = [("source.txt", response)]
                if failure == "duplicate_file":
                    sources.append(("another.txt", response))
                before = copy.deepcopy(self.records)
                with self.assertRaises(ValueError):
                    module.enrich(self.records, sources)
                self.assertEqual(self.records, before)


if __name__ == "__main__":
    unittest.main()

"""Validation checks for source-to-catalog joins; run with Python directly."""

import copy
import importlib.util
from pathlib import Path
import unittest

spec = importlib.util.spec_from_file_location("address_codes", Path(__file__).resolve().parents[1] / "scripts/import-address-codes.py")
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)


class AddressCodeImportTests(unittest.TestCase):
    def setUp(self):
        self.records = [
            {"provinceCode": "29", "provinceName": "Thành phố Hồ Chí Minh", "wardCode": "old-1", "wardName": "Xã Thanh An"},
            {"provinceCode": "29", "provinceName": "Thành phố Hồ Chí Minh", "wardCode": "old-2", "wardName": "Xã Thạnh An"},
            {"provinceCode": "29", "provinceName": "Thành phố Hồ Chí Minh", "wardCode": "old-3", "wardName": "Phường Hoà Hưng"},
        ]
        self.provinces = [{"tinh_id": 28, "tentinh": "Tp Hồ Chí Minh"}]
        self.wards = [
            {"tinh_id": 28, "ten_phuong": name, "actived": 1, "ma_phuong": f"HCM{index:03}", "phuong_id": 16000 + index, "phuong_id_neo": 45000 + index}
            for index, name in enumerate(["Xã Thanh An", "Xã Thạnh An", "Phường Hòa Hưng"], 1)
        ]

    def test_accents_and_separate_identifiers(self):
        self.assertEqual(module.enrich(self.records, self.provinces, self.wards), 3)
        self.assertEqual(self.records[0]["sourceCodes"]["ma_phuong"], "HCM001")
        self.assertEqual(self.records[1]["sourceCodes"]["ma_phuong"], "HCM002")
        self.assertEqual(self.records[2]["sourceCodes"]["ma_phuong"], "HCM003")
        self.assertTrue(all(row["provinceCode"] == "29" and row["sourceCodes"]["tinh_id"] == "28" for row in self.records))

    def test_invalid_joins_never_partially_mutate_records(self):
        for failure in ["province", "ambiguous", "duplicate_destination", "duplicate_id", "inactive", "invalid_id"]:
            with self.subTest(failure=failure):
                wards = copy.deepcopy(self.wards)
                if failure == "province":
                    wards[-1]["tinh_id"] = 99
                elif failure == "ambiguous":
                    wards[-1]["ten_phuong"] = "Xa Thanh An"
                elif failure == "duplicate_destination":
                    wards[-1]["ten_phuong"] = wards[0]["ten_phuong"]
                elif failure == "duplicate_id":
                    wards[-1]["phuong_id"] = wards[0]["phuong_id"]
                elif failure == "inactive":
                    wards[-1]["actived"] = 0
                else:
                    wards[-1]["phuong_id_neo"] = None
                before = copy.deepcopy(self.records)
                with self.assertRaises(ValueError):
                    module.enrich(self.records, self.provinces, wards)
                self.assertEqual(self.records, before)


if __name__ == "__main__":
    unittest.main()

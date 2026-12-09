"""Offline import checks for the public Fiber reference library."""
import copy
import importlib.util
from pathlib import Path
import unittest

spec = importlib.util.spec_from_file_location("fiber_library", Path(__file__).resolve().parents[1] / "scripts/import-fiber-library.py")
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)


class FiberLibraryImportTests(unittest.TestCase):
    def setUp(self):
        self.row = {"tocdo_id": 9273, "ma_td": "F300T300P0_DN5", "thuonghieu": "Fiber30_VP0 - F300T300P0_DN5 - IP dong ID9273", "iptinh": 0, "congnghe": None, "tocdo_down": None, "tocdo_up": 0, "tocdothuc": 300}

    def test_removes_embedded_identifiers_and_deduplicates_only_equal_public_records(self):
        second = {**self.row, "tocdo_id": 99999, "ma_td": "PRIVATE"}
        third = {**self.row, "tocdo_down": 500}
        response = {"error": "200", "data": [self.row, second, third]}
        original = copy.deepcopy(response)
        output = module.build(response)
        self.assertEqual(output["sourceRecordCount"], 3)
        self.assertEqual(len(output["records"]), 2)
        self.assertEqual(output["records"][0], {"name": "Fiber30_VP0 - IP dong", "download": None, "upload": 0, "referenceSpeed": 300, "technology": None, "ipType": "dynamic"})
        self.assertEqual(response, original)
        self.assertEqual(module.public_name("F1 (60Mbps/60Mbps)"), "F1 (60Mbps/60Mbps)")

    def test_embedded_codes_after_underscores_are_removed_without_losing_public_product_names(self):
        self.assertEqual(module.public_name('NL_NF500T500P0_CDN2_Home 2'), 'Home 2')
        self.assertEqual(module.public_name('NL_NF3000T3000P1_CDN0 Fiber300Eco+'), 'Fiber300Eco+')
        self.assertEqual(module.public_name('TGDD30_F300T300P0_DN3 _ IP dong'), 'TGDD30 IP dong')
        self.assertEqual(module.public_name('NL_F400T400P1_CDN0'), 'Cấu hình Fiber')

    def test_missing_flags_are_unknown_and_invalid_source_values_are_rejected(self):
        self.assertEqual(module.build({"error": 200, "data": [{**self.row, "iptinh": None}]})["records"][0]["ipType"], "unknown")
        for field, value in [("tocdo_down", -1), ("tocdo_up", "300"), ("tocdothuc", float('nan')), ("iptinh", 8), ("congnghe", 123), ("thuonghieu", "")]:
            with self.subTest(field=field):
                with self.assertRaises(ValueError):
                    module.build({"error": "200", "data": [{**self.row, field: value}]})
        with self.assertRaises(ValueError):
            module.build({"error": "500", "data": [self.row]})


if __name__ == "__main__":
    unittest.main()

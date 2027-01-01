import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import Mock

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "infra/oracle-vps/worker"))
from collection_quality import clean_links, engine_codes, refresh_file


class QualityTests(unittest.TestCase):
    def test_cache_integrity_and_failed_replacement(self):
        s3 = Mock()
        s3.head_object.return_value = {"ETag": "one", "ContentLength": 2}
        s3.download_file.side_effect = lambda b, k, p: Path(p).write_text("[]")
        with tempfile.TemporaryDirectory() as tmp:
            target = Path(tmp) / "catalog.json"
            args = (s3, "test", "data.json", target)
            self.assertTrue(refresh_file(*args))
            self.assertFalse(refresh_file(*args))
            target.write_text("xx")
            self.assertTrue(refresh_file(*args))
            s3.head_object.return_value["ETag"] = "two"
            s3.download_file.side_effect = lambda b, k, p: Path(p).write_text("!!")
            with self.assertRaises(ValueError):
                refresh_file(*args)
            self.assertEqual(target.read_text(), "[]")

    def test_validation_and_identity(self):
        number = ("group", "Brand", "A 1", "A1", "oem")
        fit = ("group", None, "Toyota", "X", "2018", 2018, 2018, "", "", "", "", True, "native", 80)
        wrong = (*fit[:6], 2010, *fit[7:])
        numbers, fits, stats = clean_links([number, number, ("b", *number[1:])],
                                           [fit, wrong, (*fit[:13], 90), (*fit[:12], "donor", 40)])
        self.assertEqual((len(numbers), len(fits), fits[0][13]), (2, 2, 90))
        self.assertEqual(stats, {"received": 7, "duplicates": 2, "accepted": 4, "rejected": 1})

    def test_engine_projection(self):
        self.assertEqual(engine_codes([{"code": "ABC", "notes": "private"}, " ABC ", {}, None, "XYZ"]), ["ABC","XYZ"])


if __name__ == "__main__":
    unittest.main()

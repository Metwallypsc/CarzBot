"""Offline source checks. No requests, customer content or live writes."""

import sys
import tempfile
from pathlib import Path
import unittest
from unittest.mock import Mock

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))

from source_readers import (
    Batch,
    PILOT,
    SourceError,
    fetch,
    normalized,
    page_numbers,
    registry_rows,
    us_data,
)
from community_sources import dealgo, managed_page
from check_sources import signature, target


class Sources(unittest.TestCase):
    def test_catalog(self):
        rows = [
            {"product": "DAN1000 — Part", "source_type": "DENSO_CATALOG"},
            {"product": "DAN2000 — Part", "source_type": "DENSO_CATALOG"},
            {"product": "KYB 123456", "source_type": "KYB_SHOCK_CATALOG"},
            {"product": "KYB 123456", "source_type": "KYB_SHOCK_CATALOG"},
            {"product": "MANN-FILTER HU 719/7 x Oil Filter", "source_type": "MANN_CATALOG"},
            {"product": "VGV", "source_type": "EGYPT_COMMUNITY_OWNER_REPORT"},
        ]
        p = [
            {"part_name": "DAN1000", "status": "Normal"},
            {"part_name": "DAN2000", "status": "Discontinued"},
        ]
        results = registry_rows(rows, p, None)
        self.assertEqual((results.scanned, results.omitted, len(results.rows)), (6, 2, 3))
        self.assertEqual(results.rows[("number", "KYB", "123456", "KYB_SHOCK_CATALOG")], 2)
        self.assertIn(("number", "MANN-FILTER", "HU7197X", "MANN_CATALOG"), results.rows)
        self.assertEqual(signature(results), signature(registry_rows(reversed(rows), p, None)))
        self.assertNotEqual(signature(results), signature(Batch()))

    def test_page_and_number_boundaries(self):
        self.assertEqual(normalized(" c 23/24 "), "C2324")
        self.assertFalse(normalized("=1+2345"))
        self.assertNotIn("3440062", page_numbers("X3440062 34400623"))
        self.assertIn("3440062", page_numbers("OE, 3440062."))

    def test_disallow_main_and_host_override(self):
        for url in [
            "postgresql://host.invalid/db",
            "postgresql://ep-lingering-shadow-avl4gdw7.example.neon.tech/db?hostaddr=127.0.0.1",
        ]:
            with self.assertRaises(SourceError):
                target({"NEON_BRANCH": "carzbot-staging", "DATABASE_URL": url})

    def test_us_mismatch(self):
        get = Mock(
            return_value={
                "Count": 1,
                "results": [
                    {
                        "Make": "KIA",
                        "Model": "Sportage",
                        "ModelYear": "2018",
                        "NHTSACampaignNumber": "22V123000",
                    }
                ],
            }
        )
        with self.assertRaises(SourceError):
            us_data("recalls", PILOT[:1], get)
        get.return_value = {"Count": 1, "Results": []}
        with self.assertRaises(SourceError):
            us_data("vpic", PILOT[:1], get)

    def test_scope_before_network(self):
        get = Mock()
        with self.assertRaises(SourceError):
            managed_page({}, get)
        get.assert_not_called()
        with self.assertRaises(SourceError):
            fetch("https://example.invalid/posts", {}, "example")
        with self.assertRaises(SourceError):
            fetch("https://api.nhtsa.gov/recalls", {}, "example")
        with self.assertRaises(SourceError):
            managed_page(
                {
                    "META_PAGE_ID": "123456",
                    "META_PAGE_TOKEN": "example",
                    "META_PAGE_RESEARCH": "approved",
                },
                Mock(return_value={"id": "987654", "category": "Cars"}),
            )

    def test_no_page_or_comment_text_saved(self):
        cfg = {"META_PAGE_ID": "123456", "META_PAGE_TOKEN": "example", "META_PAGE_RESEARCH": "approved"}
        page = {"id": "123456", "category": "Cars"}
        data = {
            "data": [{"id": "123456_1", "message": "تيل فرامل"}],
            "paging": {"next": "https://example.invalid"},
        }
        get = Mock(side_effect=[page, data])
        self.assertFalse(managed_page(cfg, get).rows)
        self.assertEqual(get.call_count, 2)
        cfg["META_COMMENT_RESEARCH"] = "approved"
        replies = {
            "data": [{"id": str(i), "message": "person@example.invalid brakes"} for i in [1, 2, 2]]
        }
        out = managed_page(cfg, Mock(side_effect=[page, data, replies]))
        self.assertEqual(out.scanned, 3)
        self.assertEqual(list(out.rows.values()), [3])
        self.assertNotIn("example.invalid", str(out))
        self.assertNotIn("123456", str(out))

    def test_dealgo_html_is_inert(self):
        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp)
            with self.assertRaises(SourceError):
                dealgo({}, folder)
            article = '<article data-kind="facebook"><small>{}Facebook Home · facebook</small><h2>Air filter</h2><p>secret</p><a href="https://www.facebook.com/{}">link</a></article>'
            body = "<title>DeAlgo discovery snapshot</title><script>throw Error()</script>"
            body += "".join(article.format("", "123456/posts/" + str(n)) for n in (123, 124, 124, 125))
            body += article.format("Sample · ", "123456/posts/126")
            body += article.format("", "groups/123456/posts/127") + article.format(
                "", "654321/posts/128"
            )
            (folder / "export.html").write_text(body, encoding="utf-8")
            with self.assertRaises(SourceError):
                dealgo({}, folder)
            out = dealgo({"DEALGO_EXPORT_RESEARCH": "approved", "DEALGO_PAGE_ID": "123456"}, folder)
            self.assertEqual((out.scanned, list(out.rows.values())), (3, [3]))
            self.assertNotIn("secret", str(out))


if __name__ == "__main__":
    unittest.main()

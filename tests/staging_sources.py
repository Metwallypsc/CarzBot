"""Run only against staging inside a rollback-only transaction."""

import csv
import sys
from pathlib import Path
from collections import Counter

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from check_sources import ROOT, target, dotenv_values, psycopg, certifi, save
from source_readers import Batch


def verify():
    env = dotenv_values(ROOT / ".env.local", interpolate=False)
    with psycopg.connect(
        target(env),
        sslmode="verify-full",
        sslrootcert=certifi.where(),
        connect_timeout=10,
        autocommit=True,
    ) as db:
        with db.transaction(force_rollback=True):
            db.execute("SET LOCAL statement_timeout='20s'")
            assert db.execute("SELECT pg_try_advisory_xact_lock(13082027)").fetchone()[0]
            assert (
                db.execute(
                    "SELECT count(*) FROM carzbot_v2.source_latest WHERE state='ready' AND source IN ('kyb_pdf','registry')"
                ).fetchone()[0]
                == 2
            )
            expected = set(
                db.execute("""SELECT DISTINCT brand,code FROM carzbot_v2.source_review
                       WHERE disposition='candidate'""").fetchall()
            )
            assert expected
            with (ROOT / "test-results/sources/research-only.csv").open(encoding="utf-8-sig") as f:
                rows = list(csv.DictReader(f))
            assert len(rows) == len(expected)
            assert {(row["manufacturer"], row["normalized_number"]) for row in rows} == expected
            assert all(row["status"] == "UNVERIFIED" for row in rows)
            with (ROOT / "test-results/sources/kyb-pending.csv").open(encoding="utf-8-sig") as f:
                pages = list(csv.DictReader(f))
            assert pages and all(
                row["publisher_reference"].endswith(row["page"][row["page"].index("#") :])
                for row in pages
            )
            assert all(row["publisher_reference"].startswith("https://kyb-europe.com/") for row in pages)
            baseline = db.execute("SELECT count(*) FROM carzbot_v2.part_numbers").fetchone()
            fixture = Batch(scanned=3, rows=Counter({("topic", "Facebook", "brakes", "QA"): 3}))
            assert save(db, "meta", fixture, "ok") == "new snapshot"
            assert save(db, "meta", fixture, "ok") == "reused"
            assert db.execute(
                "SELECT count(*) FROM carzbot_v2.source_review WHERE source='meta'"
            ).fetchone() == (1,)
            save(db, "meta", None, "no_access")
            assert db.execute(
                "SELECT count(*) FROM carzbot_v2.source_review WHERE source='meta'"
            ).fetchone() == (0,)
            assert db.execute("SELECT count(*) FROM carzbot_v2.part_numbers").fetchone() == baseline
        assert not db.execute(
            "SELECT EXISTS(SELECT FROM carzbot_v2.source_observations_review WHERE context='QA')"
        ).fetchone()[0]
        print(
            "PASS staging isolation, refresh reuse, failed snapshot exclusion, rollback and CSV reconciliation"
        )


if __name__ == "__main__":
    try:
        verify()
    except Exception as err:
        print("Staging research check failed", type(err).__name__, getattr(err, "sqlstate", ""))
        raise SystemExit(1) from None

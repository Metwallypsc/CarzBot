"""Create a local CSV with one row per absent manufacturer/number pair. Staging only."""

import csv
from pathlib import Path
import tempfile

from check_sources import ROOT, target, dotenv_values, psycopg, certifi


def export():
    cfg = dotenv_values(ROOT / ".env.local", interpolate=False)
    with psycopg.connect(
        target(cfg), sslmode="verify-full", sslrootcert=certifi.where(), connect_timeout=10
    ) as db:
        db.execute("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY")
        db.execute("SET LOCAL statement_timeout='20s'")
        ready = db.execute("""SELECT count(*) FROM carzbot_v2.source_latest
                             WHERE source IN ('registry','kyb_pdf') AND state='ready'""").fetchone()[0]
        if ready != 2:
            raise ValueError("Incomplete snapshots")
        rows = db.execute("""SELECT brand,code,
              string_agg(DISTINCT context, ' | ' ORDER BY context) FILTER(WHERE kind='number'),
              string_agg(DISTINCT context, ' | ' ORDER BY context) FILTER(WHERE kind='page'),
              count(*) FILTER(WHERE kind='page'),
              max(checked_at) AT TIME ZONE 'UTC'
              FROM carzbot_v2.source_review WHERE disposition='candidate'
              GROUP BY brand,code ORDER BY brand,code""").fetchall()
        pending = db.execute("""WITH pages AS MATERIALIZED (
                SELECT DISTINCT code,context FROM carzbot_v2.source_review WHERE kind='page'
            ), gap AS MATERIALIZED (
                SELECT id,category FROM carzbot_v2.evidence_queue WHERE active AND state='pending'
            )
            SELECT DISTINCT g.id,g.category,n.mpn_norm,p.context
            FROM carzbot_v2.part_numbers n JOIN pages p ON p.code=n.mpn_norm
            JOIN gap g ON g.id=n.part_group_id WHERE upper(n.brand)='KYB'
            ORDER BY 1,3,4""").fetchall()
    directory = ROOT / "test-results" / "sources"
    directory.mkdir(exist_ok=True, parents=True)
    target_file = directory / "research-only.csv"
    with tempfile.NamedTemporaryFile(
        mode="w", dir=directory, newline="", encoding="utf-8-sig", delete=False
    ) as f:
        writer = csv.writer(f)
        writer.writerow(
            [
                "manufacturer",
                "normalized_number",
                "registry",
                "pdf_pages",
                "page_matches",
                "latest_check_utc",
                "status",
                "next_step",
            ]
        )
        for row in rows:
            cells = [str(value) if value is not None else "" for value in row]
            if any(value.lstrip().startswith(("+", "-", "=", "@")) for value in cells):
                raise ValueError("Unsafe CSV")
            writer.writerow(
                [
                    *cells,
                    "UNVERIFIED",
                    "Check product status, exact OE, market, variant, engine, year, side and two independent references",
                ]
            )
    Path(f.name).replace(target_file)
    export_pages(directory, pending)
    print("Exported", len(rows), "research leads to test-results/sources/research-only.csv")


def export_pages(directory, pending):
    import re
    from urllib.parse import quote

    target_file = directory / "kyb-pending.csv"
    with tempfile.NamedTemporaryFile(
        mode="w", dir=directory, newline="", encoding="utf-8-sig", delete=False
    ) as f:
        writer = csv.writer(f)
        writer.writerow(
            ["group_id", "category", "number", "page", "publisher_reference", "staging_review", "status"]
        )
        for group, category, code, context in pending:
            match = re.fullmatch(r"kyb_(shock|spring)\.pdf#page=([1-9][0-9]{0,2})", context)
            if not match or not re.fullmatch(r"[A-Z0-9]+", code):
                raise ValueError("Invalid reference")
            name = (
                "Shock-Absorber-Catalogue-2022-Version-A-ENG"
                if match[1] == "shock"
                else "Coil-Spring-Catalogue-2022-Version-A-ENG"
            )
            link = f"https://kyb-europe.com/wp-content/uploads/2022/06/KYB-{name}.pdf#page={match[2]}"
            review = "http://localhost:3000/admin/evidence/" + quote(group, safe="")
            cells = [
                group,
                category,
                code,
                context,
                link,
                review,
                "NUMBER ONLY - verify exact application and second publisher",
            ]
            writer.writerow(
                ["'" + s if s.lstrip().startswith(("+", "-", "=", "@")) else s for s in cells]
            )
    Path(f.name).replace(target_file)
    print("Pending groups", len({r[0] for r in pending}), "references", len(pending))


if __name__ == "__main__":
    try:
        export()
    except Exception as e:
        print("Unable to export research leads", type(e).__name__)
        raise SystemExit(1) from None

"""Read-only sources into staff-only staging tables. Never runs Prefect or updates the live catalog."""

import argparse
import hashlib
import json
from pathlib import Path
import re
from urllib.parse import urlsplit

import certifi
import psycopg
from dotenv import dotenv_values

from source_readers import PILOT, SourceError, registry, pdf_index, us_data
from community_sources import managed_page, dealgo

ROOT = Path(__file__).resolve().parents[1]
SCHEMA = ROOT / "infra/oracle-vps/sql/008_source_review.sql"
SOURCES = ("registry", "kyb_pdf", "vpic", "recalls", "meta", "dealgo")
BLOCKED = {"no_access", "no_scope", "no_export"}
REASONS = BLOCKED | {"invalid", "unavailable", "rate_limit", "incomplete"}


def target(cfg):
    dsn = cfg.get("DATABASE_URL") or ""
    url = urlsplit(dsn)
    if (
        cfg.get("NEON_BRANCH") != "carzbot-staging"
        or url.scheme not in {"postgres", "postgresql"}
        or not re.fullmatch(
            r"ep-lingering-shadow-avl4gdw7(-pooler)?\.[\w.-]+\.neon\.tech", url.hostname or ""
        )
        or re.search("(?:host|service|options|port)=", url.query, re.I)
    ):
        raise SourceError("invalid")
    params = psycopg.conninfo.conninfo_to_dict(dsn)
    if params.get("host") != url.hostname or set(params) - {
        "user",
        "password",
        "host",
        "port",
        "dbname",
        "sslmode",
        "channel_binding",
    }:
        raise SourceError("invalid")
    return dsn


def load(db, name):
    if name == "registry":
        return registry(dotenv_values(ROOT / ".env.aws.carzbot.local", interpolate=False))
    if name == "kyb_pdf":
        return pdf_index(ROOT / "data/research")
    if name in ("vpic", "recalls"):
        for key, make, model, year in PILOT:
            if not db.execute(
                """SELECT 1 FROM carzbot_v2.egypt_vehicles
                    WHERE active AND sold_in_egypt AND id=%s AND brand_en=%s
                    AND split_part(model_en,' (',1)=%s AND %s BETWEEN year_from AND year_to""",
                (key, make, model, year),
            ).fetchone():
                raise SourceError("no_scope")
        return us_data(name, PILOT)
    settings = dotenv_values(ROOT / ".env.meta.local", interpolate=False)
    if name == "meta":
        return managed_page(settings)
    return dealgo(settings, ROOT / ".local/dealgo")


def signature(batch):
    rows = sorted((list(item), n) for item, n in batch.rows.items())
    payload = json.dumps([rows, batch.scanned, batch.omitted], separators=(",", ":"))
    return hashlib.sha256(payload.encode()).hexdigest()


def save(db, source, batch, reason):
    with db.transaction():
        if batch is None:
            db.execute(
                "INSERT INTO carzbot_v2.source_checks (source,state,reason) VALUES (%s,%s,%s)",
                (source, "blocked" if reason in BLOCKED else "failed", reason),
            )
            return "no snapshot"
        fingerprint = signature(batch)
        previous = db.execute(
            """SELECT id FROM carzbot_v2.source_checks
            WHERE source=%s AND digest=%s AND snapshot IS NULL LIMIT 1""",
            (source, fingerprint),
        ).fetchone()
        check = db.execute(
            """INSERT INTO carzbot_v2.source_checks
             (source,state,reason,source_at,scanned,omitted,digest,snapshot)
             VALUES (%s,'ready','ok',%s,%s,%s,%s,%s) RETURNING id""",
            (
                source,
                batch.stamp,
                batch.scanned,
                batch.omitted,
                fingerprint,
                previous[0] if previous else None,
            ),
        ).fetchone()[0]
        if previous:
            return "reused"
        with (
            db.cursor() as cur,
            cur.copy("""COPY carzbot_v2.source_observations_review
              (check_id,kind,brand,code,context,mentions) FROM STDIN""") as copy,
        ):
            for item, count in batch.rows.items():
                copy.write_row((check, *item, count))
        return "new snapshot"


def main(args):
    cfg = dotenv_values(ROOT / ".env.local", interpolate=False)
    with psycopg.connect(
        target(cfg),
        sslmode="verify-full",
        sslrootcert=certifi.where(),
        connect_timeout=10,
        autocommit=True,
    ) as db:
        db.execute("SET statement_timeout='35s'")
        if args.install_staging:
            db.execute(SCHEMA.read_text(encoding="utf-8"))
            print("Staging research schema installed")
            return 0
        if not args.record_staging:
            db.execute("SET default_transaction_read_only=on")
        if not db.execute("SELECT pg_try_advisory_lock(13082027)").fetchone()[0]:
            print("Research refresh already in progress")
            return 1
        failed = False
        for name in args.source or SOURCES:
            reason = "ok"
            batch = None
            try:
                batch = load(db, name)
            except SourceError as error:
                reason = str(error) if str(error) in REASONS else "invalid"
            except (KeyError, ValueError, TypeError, AttributeError):
                reason = "invalid"
            except Exception:
                reason = "unavailable"
            state = "preview"
            if args.record_staging:
                state = save(db, name, batch, reason)
            print(
                name,
                reason,
                state,
                dict(scanned=batch.scanned, omitted=batch.omitted, rows=len(batch.rows))
                if batch
                else {},
                flush=True,
            )
            if not batch and (name not in ("meta", "dealgo") or reason not in BLOCKED or args.source):
                failed = True
        return int(failed)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    modes = parser.add_mutually_exclusive_group()
    modes.add_argument("--install-staging", action="store_true")
    modes.add_argument("--record-staging", action="store_true")
    parser.add_argument("--source", choices=SOURCES, action="append")
    try:
        raise SystemExit(main(parser.parse_args()))
    except Exception as error:
        print("Source check stopped", type(error).__name__, getattr(error, "sqlstate", ""))
        raise SystemExit(1) from None

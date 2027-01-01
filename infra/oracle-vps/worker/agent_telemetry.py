"""
Shared telemetry helper for all CarzBot 2.0 Oracle VPS Agents.
Logs every execution into `carzbot_v2.ingestion_runs` and updates `carzbot_v2.data_sources`
so `/admin/agents` displays real-time status, durations, row counts, and errors.
"""
import json
import logging
import os
import time
from typing import Any, Optional

import psycopg


def start_agent_run(
    agent_name: str,
    source_slug: Optional[str] = None,
    trigger_kind: str = "scheduled",
    flow_run_id: str = "",
) -> tuple[Optional[int], float]:
    t0 = time.monotonic()
    db_url = os.environ.get("DATABASE_URL", "")
    if not db_url:
        return None, t0
    try:
        with psycopg.connect(db_url) as conn:
            row = conn.execute(
                """
                INSERT INTO carzbot_v2.ingestion_runs
                  (agent_name, source_slug, flow_run_id, trigger_kind, status, started_at)
                VALUES (%s, %s, %s, %s, 'running', now())
                RETURNING id
                """,
                (agent_name, source_slug, flow_run_id[:120], trigger_kind),
            ).fetchone()
            conn.commit()
            return int(row[0]), t0
    except Exception as exc:
        logging.warning('Run start telemetry unavailable (%s)', type(exc).__name__)
        return None, t0


def finish_agent_run(
    run_id: Optional[int],
    t0: float,
    status: str,
    records_read: int = 0,
    records_written: int = 0,
    records_quarantined: int = 0,
    summary: Optional[dict[str, Any]] = None,
    error_message: str = "",
    source_updates: Optional[list[tuple[str, str, int]]] = None,
) -> None:
    db_url = os.environ.get("DATABASE_URL", "")
    if not db_url:
        return
    duration_ms = int((time.monotonic() - t0) * 1000)
    try:
        with psycopg.connect(db_url) as conn:
            if run_id is not None:
                conn.execute(
                    """
                    UPDATE carzbot_v2.ingestion_runs
                    SET status = %s,
                        finished_at = now(),
                        duration_ms = %s,
                        records_read = %s,
                        records_written = %s,
                        records_quarantined = %s,
                        summary = %s::jsonb,
                        error_message = %s
                    WHERE id = %s
                    """,
                    (
                        status,
                        duration_ms,
                        int(records_read),
                        int(records_written),
                        int(records_quarantined),
                        json.dumps(summary or {}, ensure_ascii=False),
                        (error_message or "")[:1000],
                        run_id,
                    ),
                )
            for slug, src_status, cnt in source_updates or []:
                conn.execute(
                    """
                    UPDATE carzbot_v2.data_sources
                    SET last_run_at = now(),
                        last_status = %s,
                        last_records_count = %s,
                        updated_at = now()
                    WHERE slug = %s
                    """,
                    (src_status, int(cnt), slug),
                )
            conn.commit()
    except Exception as exc:
        logging.warning('Run completion telemetry unavailable (%s)', type(exc).__name__)

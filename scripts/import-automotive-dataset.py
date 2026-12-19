"""Normalize AutomotiveDataset.com bulk exports (CSV or JSON) for CarzBot ingestion.

Usage (offline, zero credentials embedded):
  python scripts/import-automotive-dataset.py --kind ymm-specs --input path/to/ymm-specs.csv --out .local/data/ad-ymm-specs.json
  python scripts/import-automotive-dataset.py --kind maintenance --input path/to/maintenance.json --out .local/data/ad-maintenance.json
  python scripts/import-automotive-dataset.py --kind parts --input path/to/auto-parts-catalog.csv --out .local/data/ad-parts.json

Supported AutomotiveDataset bulk databases:
  - ymm-specs:   Basic / Comprehensive YMM Specs Database (1981-2027 makes, models, trims, engines, dimensions)
  - maintenance: Maintenance Schedules Database (factory mileage/month service intervals & checkpoints)
  - parts:       Auto Parts Catalog & Fitment Database (genuine OEM part numbers, supersessions, fitment links)
"""
from __future__ import annotations

import argparse
import csv
import json
import pathlib
import re
from collections import defaultdict


def clean(value: object) -> str:
    return re.sub(r"\s+", " ", str(value or "").strip())


def parse_year(value: object) -> int | None:
    m = re.search(r"\b(19[89]\d|20[0-3]\d)\b", str(value or ""))
    return int(m.group(1)) if m else None


def parse_int(value: object) -> int | None:
    s = re.sub(r"[^0-9]", "", str(value or ""))
    return int(s) if s else None


def load_rows(path: pathlib.Path) -> list[dict]:
    if path.suffix.lower() == ".csv":
        with path.open("r", encoding="utf-8-sig", newline="") as f:
            return [dict(row) for row in csv.DictReader(f)]
    raw = json.loads(path.read_text(encoding="utf-8"))
    if isinstance(raw, list):
        return [r for r in raw if isinstance(r, dict)]
    if isinstance(raw, dict):
        for key in ("data", "results", "items", "records", "rows", "parts", "schedules"):
            if isinstance(raw.get(key), list):
                return [r for r in raw[key] if isinstance(r, dict)]
    return []


def pick(row: dict, *keys: str) -> str:
    lower_map = {k.lower().strip(): v for k, v in row.items()}
    for k in keys:
        v = lower_map.get(k.lower())
        if v is not None and clean(v):
            return clean(v)
    return ""


def normalize_ymm_specs(rows: list[dict]) -> dict:
    grouped: dict[tuple[str, str], dict] = {}
    for row in rows:
        make = pick(row, "make", "brand", "make_name", "manufacturer")
        model = pick(row, "model", "model_name")
        if not make or not model:
            continue
        key = (make.lower(), model.lower())
        entry = grouped.get(key)
        if not entry:
            entry = {
                "source": "automotive_dataset_ymm_specs",
                "make": make,
                "model": model,
                "years": set(),
                "trims": set(),
                "engines": set(),
                "transmissions": set(),
                "fuelTypes": set(),
                "driveTypes": set(),
                "bodyStyles": set(),
            }
            grouped[key] = entry

        year = parse_year(pick(row, "year", "model_year", "modelyear"))
        if year:
            entry["years"].add(year)
        for field, cols in (
            ("trims", ("trim", "trim_name", "grade", "series")),
            ("engines", ("engine", "engine_code", "engine_type", "displacement", "engine_displacement")),
            ("transmissions", ("transmission", "transmission_style", "gearbox")),
            ("fuelTypes", ("fuel_type", "fuel", "primary_fuel_type")),
            ("driveTypes", ("drive_type", "drivetrain", "drive")),
            ("bodyStyles", ("body_style", "body_type", "body_class")),
        ):
            val = pick(row, *cols)
            if val:
                entry[field].add(val)

    records = []
    makes = set()
    for entry in sorted(grouped.values(), key=lambda x: (x["make"].lower(), x["model"].lower())):
        makes.add(entry["make"])
        records.append({
            "source": entry["source"],
            "make": entry["make"],
            "model": entry["model"],
            "years": sorted(entry["years"]),
            "trims": sorted(entry["trims"]),
            "engines": sorted(entry["engines"]),
            "transmissions": sorted(entry["transmissions"]),
            "fuelTypes": sorted(entry["fuelTypes"]),
            "driveTypes": sorted(entry["driveTypes"]),
            "bodyStyles": sorted(entry["bodyStyles"]),
        })
    return {
        "source": "automotive_dataset",
        "kind": "ymm-specs",
        "makes": len(makes),
        "models": len(records),
        "records": records,
    }


def normalize_maintenance(rows: list[dict]) -> dict:
    grouped: dict[tuple[str, str, int | None], dict] = {}
    for row in rows:
        make = pick(row, "make", "brand")
        model = pick(row, "model", "model_name")
        task = pick(row, "task", "service", "item", "description", "maintenance_item")
        if not make or not model or not task:
            continue
        year = parse_year(pick(row, "year", "model_year"))
        mileage = parse_int(pick(row, "mileage", "interval_miles", "miles", "km", "kilometers"))
        months = parse_int(pick(row, "months", "interval_months"))
        key = (make.lower(), model.lower(), year)
        entry = grouped.get(key)
        if not entry:
            entry = {
                "make": make,
                "model": model,
                "year": year,
                "milestones": defaultdict(set),
            }
            grouped[key] = entry
        entry["milestones"][(mileage, months)].add(task)

    records = []
    for entry in sorted(grouped.values(), key=lambda x: (x["make"].lower(), x["model"].lower(), x["year"] or 0)):
        milestones = [
            {
                "mileage": m_key[0],
                "intervalMonths": m_key[1],
                "items": sorted(tasks),
            }
            for m_key, tasks in sorted(entry["milestones"].items(), key=lambda kv: (kv[0][0] or 0, kv[0][1] or 0))
        ]
        records.append({
            "make": entry["make"],
            "model": entry["model"],
            "year": entry["year"],
            "milestones": milestones,
        })
    return {
        "source": "automotive_dataset",
        "kind": "maintenance",
        "vehicles": len(records),
        "records": records,
    }


def normalize_parts(rows: list[dict]) -> dict:
    grouped: dict[tuple[str, str], dict] = {}
    for row in rows:
        oem = pick(row, "oem_number", "part_number", "partNumber", "oe_number", "oem")
        name = pick(row, "part_name", "name", "description", "title")
        if not oem or not name:
            continue
        make = pick(row, "make", "brand", "manufacturer")
        model = pick(row, "model", "model_name")
        category = pick(row, "category", "part_category", "group", "system")
        superseded_by = pick(row, "superseded_by", "supersession", "replaced_by")
        year_from = parse_year(pick(row, "year_from", "from_year", "year"))
        year_to = parse_year(pick(row, "year_to", "to_year", "year"))

        norm_oem = re.sub(r"[^A-Z0-9]", "", oem.upper())
        key = (make.lower(), norm_oem)
        entry = grouped.get(key)
        if not entry:
            entry = {
                "source": "automotive_dataset_parts",
                "manufacturer": make or None,
                "oemNumber": oem,
                "oemKey": norm_oem,
                "name": name,
                "category": category or None,
                "supersededBy": set(),
                "fitments": set(),
            }
            grouped[key] = entry

        if superseded_by:
            entry["supersededBy"].add(superseded_by)
        if make and model:
            span = f"{year_from or ''}-{year_to or ''}".strip("-")
            entry["fitments"].add(f"{make} {model}" + (f" ({span})" if span else ""))

    records = []
    for entry in sorted(grouped.values(), key=lambda x: ((x["manufacturer"] or "").lower(), x["oemKey"])):
        records.append({
            "source": entry["source"],
            "manufacturer": entry["manufacturer"],
            "oemNumber": entry["oemNumber"],
            "oemKey": entry["oemKey"],
            "name": entry["name"],
            "category": entry["category"],
            "supersededBy": sorted(entry["supersededBy"]),
            "fitments": sorted(entry["fitments"]),
        })
    return {
        "source": "automotive_dataset",
        "kind": "parts",
        "uniqueParts": len(records),
        "records": records,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Normalize AutomotiveDataset.com bulk CSV/JSON exports.")
    parser.add_argument("--kind", choices=["ymm-specs", "maintenance", "parts"], required=True)
    parser.add_argument("--input", required=True, help="Path to CSV or JSON export from AutomotiveDataset Member Portal")
    parser.add_argument("--out", required=True, help="Output JSON path")
    args = parser.parse_args()

    rows = load_rows(pathlib.Path(args.input))
    if args.kind == "ymm-specs":
        payload = normalize_ymm_specs(rows)
    elif args.kind == "maintenance":
        payload = normalize_maintenance(rows)
    else:
        payload = normalize_parts(rows)

    out_path = pathlib.Path(args.out)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Normalized {len(rows)} input rows ({args.kind}) -> {out_path}")


if __name__ == "__main__":
    main()

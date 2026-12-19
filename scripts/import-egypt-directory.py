"""Normalize Egyptian market vehicle directory exports from Apify Hatla2ee or CarAPIs ContactCars.

Usage (offline, zero credentials embedded):
  python scripts/import-egypt-directory.py --source hatla2ee --input path/to/apify-dataset.json --out .local/data/egypt-directory.json
  python scripts/import-egypt-directory.py --source contactcars --input path/to/carapis-vehicles.json --out .local/data/egypt-directory.json

Policy:
  - Extracts ONLY structured vehicle taxonomy (make, model, trim, model years, body style,
    transmission, fuel type, engine CC) to map Egyptian market trims and year-by-year differences.
  - Intentionally EXCLUDES seller contact PII and third-party watermarked used-car ad photos.
    Keep CarzBot vehicle photos sourced from CC-licensed Wikimedia Commons or official brand press kits.
"""
from __future__ import annotations

import argparse
import json
import pathlib
import re
from collections import defaultdict


def clean_str(value: object) -> str:
    return re.sub(r"\s+", " ", str(value or "").strip())


def parse_year(value: object) -> int | None:
    m = re.search(r"\b(19[89]\d|20[0-3]\d)\b", str(value or ""))
    return int(m.group(1)) if m else None


def extract_records(raw: object, source: str) -> list[dict]:
    items = raw if isinstance(raw, list) else (raw.get("results") or raw.get("data") or raw.get("items") or [] if isinstance(raw, dict) else [])
    grouped: dict[tuple[str, str], dict] = {}

    for row in items:
        if not isinstance(row, dict):
            continue
        make = clean_str(row.get("make") or row.get("brand") or row.get("makeName"))
        model = clean_str(row.get("model") or row.get("modelName"))
        if not make or not model:
            continue

        trim = clean_str(row.get("trim") or row.get("variant") or row.get("category") or row.get("class"))
        year = parse_year(row.get("year") or row.get("modelYear") or row.get("model_year"))
        transmission = clean_str(row.get("transmission") or row.get("gearbox"))
        fuel = clean_str(row.get("fuel_type") or row.get("fuelType") or row.get("fuel"))
        body = clean_str(row.get("body_style") or row.get("bodyStyle") or row.get("bodyType"))
        cc = clean_str(row.get("engine_cc") or row.get("engineCapacity") or row.get("cc"))

        key = (make.lower(), model.lower())
        entry = grouped.get(key)
        if not entry:
            entry = {
                "source": source,
                "make": make,
                "model": model,
                "years": set(),
                "trims": set(),
                "transmissions": set(),
                "fuelTypes": set(),
                "bodyStyles": set(),
                "engineCapacities": set(),
                "listingCount": 0,
            }
            grouped[key] = entry

        entry["listingCount"] += 1
        if year:
            entry["years"].add(year)
        if trim:
            entry["trims"].add(trim)
        if transmission:
            entry["transmissions"].add(transmission)
        if fuel:
            entry["fuelTypes"].add(fuel)
        if body:
            entry["bodyStyles"].add(body)
        if cc:
            entry["engineCapacities"].add(cc)

    out = []
    for entry in sorted(grouped.values(), key=lambda x: (x["make"].lower(), x["model"].lower())):
        out.append({
            "source": entry["source"],
            "make": entry["make"],
            "model": entry["model"],
            "years": sorted(entry["years"]),
            "trims": sorted(entry["trims"]),
            "transmissions": sorted(entry["transmissions"]),
            "fuelTypes": sorted(entry["fuelTypes"]),
            "bodyStyles": sorted(entry["bodyStyles"]),
            "engineCapacities": sorted(entry["engineCapacities"]),
            "listingCount": entry["listingCount"],
        })
    return out


def main() -> None:
    parser = argparse.ArgumentParser(description="Normalize Hatla2ee / ContactCars Egypt vehicle directory exports.")
    parser.add_argument("--source", choices=["hatla2ee", "contactcars"], required=True)
    parser.add_argument("--input", required=True, help="Path to JSON dataset downloaded from Apify or CarAPIs")
    parser.add_argument("--out", required=True, help="Output path for normalized Egypt model directory JSON")
    args = parser.parse_args()

    raw = json.loads(pathlib.Path(args.input).read_text(encoding="utf-8"))
    records = extract_records(raw, args.source)
    by_make: dict[str, int] = defaultdict(int)
    for r in records:
        by_make[r["make"]] += 1

    out_path = pathlib.Path(args.out)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    payload = {
        "source": args.source,
        "makes": len(by_make),
        "models": len(records),
        "records": records,
    }
    out_path.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Normalized {len(records)} models across {len(by_make)} makes from {args.source} -> {out_path}")


if __name__ == "__main__":
    main()

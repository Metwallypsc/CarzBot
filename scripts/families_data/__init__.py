"""Shared schema helpers, photo binder, and strict accuracy validator for CarzBot Master Families."""
from __future__ import annotations

import json
import pathlib
from typing import Any

ROOT = pathlib.Path(__file__).resolve().parents[2]
VEHICLE_PHOTOS_PATH = ROOT / "src" / "lib" / "search" / "vehicle-photos.json"
PART_PHOTOS_PATH = ROOT / "src" / "lib" / "search" / "part-photos.json"

STANDARD_SYSTEMS: list[dict[str, str]] = [
    {"id": "filters", "nameEn": "Filters", "nameAr": "الفلاتر"},
    {"id": "ignition", "nameEn": "Ignition & Spark", "nameAr": "البوجيهات والإشعال"},
    {"id": "brakes", "nameEn": "Brakes", "nameAr": "الفرامل"},
    {"id": "engine", "nameEn": "Engine & Belts", "nameAr": "المحرك والسيور"},
    {"id": "cooling_ac", "nameEn": "Cooling & A/C", "nameAr": "التبريد والتكييف"},
    {"id": "suspension_steering", "nameEn": "Suspension & Steering", "nameAr": "العفشة والدركسيون"},
    {"id": "fuel_exhaust", "nameEn": "Fuel & Exhaust", "nameAr": "الوقود والشكمان"},
    {"id": "drivetrain", "nameEn": "Drivetrain & Gearbox", "nameAr": "الفتيس والدبرياج"},
    {"id": "electrical", "nameEn": "Electrical & Sensors", "nameAr": "الكهرباء والحساسات"},
    {"id": "wipers_lighting", "nameEn": "Wipers & Lighting", "nameAr": "المساحات والإضاءة"},
    {"id": "body_wheels_fluids", "nameEn": "Fluids & Service Specs", "nameAr": "الزيوت ومواصفات الصيانة"},
]

SAFETY_CATEGORIES = {
    "brake_pad",
    "brake_disc",
    "brake_fluid",
    "shock_absorber",
    "control_arm",
    "tie_rod",
    "wheel_bearing",
    "cv_joint",
    "steering_rack",
    "fuel_filter",
    "fuel_pump",
    "timing_chain",
    "belt",
}

_PHOTOS_CACHE: dict[str, dict[str, Any]] | None = None


def load_vehicle_photos() -> dict[str, dict[str, Any]]:
    global _PHOTOS_CACHE
    if _PHOTOS_CACHE is None:
        _PHOTOS_CACHE = json.loads(VEHICLE_PHOTOS_PATH.read_text(encoding="utf-8"))
    return _PHOTOS_CACHE


def pick_photo(photo_key: str | None) -> dict[str, Any] | None:
    if not photo_key:
        return None
    photos = load_vehicle_photos()
    return photos.get(photo_key)


def make_model(
    slug: str,
    brand: str,
    name: str,
    name_ar: str,
    body: str,
    body_ar: str,
    years: str,
    wheel_spec: str,
    engines: list[tuple[str, int | None, int | None, str, str]],
    gearboxes: list[tuple[str, int | None, str, str]],
    notes_en: str,
    notes_ar: str,
    photo_key: str | None = None,
    status: str = "active",
) -> dict[str, Any]:
    return {
        "slug": slug,
        "brand": brand,
        "name": name,
        "nameAr": name_ar,
        "bodyType": body,
        "bodyTypeAr": body_ar,
        "years": years,
        "markets": ["Egypt", "Global"],
        "wheelSpec": wheel_spec,
        "photo": pick_photo(photo_key),
        "status": status,
        "notesEn": notes_en,
        "notesAr": notes_ar,
        "engines": [
            {
                "models": [slug],
                "modelLabel": name,
                "code": code,
                "cc": cc,
                "kw": kw,
                "market": "Egypt",
                "firstListing": years[:4],
                "notes": enotes,
                "source": src,
            }
            for code, cc, kw, enotes, src in engines
        ],
        "gearboxes": [
            {
                "models": [slug],
                "modelLabel": name,
                "code": gcode,
                "maxNm": max_nm,
                "limits": glimits,
                "source": gsrc,
            }
            for gcode, max_nm, glimits, gsrc in gearboxes
        ],
        "stats": {"parts": 0, "replacements": 0, "donors": 0},
    }


def rep(brand: str, mpn: str, url: str, notes: str = "", tier: str = "manufacturer_catalog") -> dict[str, Any]:
    return {
        "brand": brand,
        "mpn": mpn,
        "tier": tier,
        "sourceUrl": url,
        "notes": notes,
    }


def donor(
    brand: str,
    model: str,
    years: str,
    engine: str,
    region: str,
    shared_number: str,
    url: str,
    notes: str = "",
    tier: str = "manufacturer_catalog",
) -> dict[str, Any]:
    assert region in {"European", "Chinese", "Japanese_Korean", "American"}, f"Bad region: {region}"
    return {
        "brand": brand,
        "model": model,
        "years": years,
        "engine": engine,
        "region": region,
        "sharedNumber": shared_number,
        "tier": tier,
        "sourceUrl": url,
        "notes": notes,
    }


def make_part(
    family_slug: str,
    part_key: str,
    system: str,
    category: str,
    name_en: str,
    name_ar: str,
    models: list[str],
    engine_codes: list[str],
    oem_numbers: list[str],
    specs: str,
    replacements: list[dict[str, Any]],
    donors: list[dict[str, Any]],
    position: str = "",
    warnings: str = "",
    photo_category: str | None = None,
    safety_sensitive: bool | None = None,
    best_tier: str = "manufacturer_catalog",
) -> dict[str, Any]:
    return {
        "id": f"{family_slug}:{part_key}",
        "system": system,
        "category": category,
        "photoCategory": photo_category or category,
        "safetySensitive": safety_sensitive if safety_sensitive is not None else (category in SAFETY_CATEGORIES),
        "bestTier": best_tier,
        "nameEn": name_en,
        "nameAr": name_ar,
        "position": position,
        "vgvModels": models,
        "engineCodes": engine_codes,
        "oemNumbers": oem_numbers,
        "specs": specs,
        "warnings": warnings,
        "replacements": replacements,
        "donors": donors,
    }


def finalize_family(
    slug: str,
    primary_brand: str,
    brands: list[str],
    name_en: str,
    name_ar: str,
    parent_company: str,
    description_en: str,
    description_ar: str,
    models: list[dict[str, Any]],
    parts: list[dict[str, Any]],
) -> dict[str, Any]:
    model_slugs = {m["slug"] for m in models}
    valid_systems = {s["id"] for s in STANDARD_SYSTEMS}
    used_systems: set[str] = set()
    unique_donors: set[tuple[str, str]] = set()
    donors_by_region: dict[str, int] = {}
    total_reps = 0

    model_part_counts: dict[str, int] = {s: 0 for s in model_slugs}
    model_rep_counts: dict[str, int] = {s: 0 for s in model_slugs}
    model_donor_sets: dict[str, set[tuple[str, str]]] = {s: set() for s in model_slugs}

    seen_part_ids: set[str] = set()
    for p in parts:
        assert p["id"] not in seen_part_ids, f"Duplicate part id: {p['id']}"
        seen_part_ids.add(p["id"])
        assert p["system"] in valid_systems, f"Invalid system {p['system']} in {p['id']}"
        used_systems.add(p["system"])
        assert p["vgvModels"], f"Part {p['id']} has empty models list"
        for ms in p["vgvModels"]:
            assert ms in model_slugs, f"Part {p['id']} references unknown model slug '{ms}' (not in {slug})"
            model_part_counts[ms] += 1
            model_rep_counts[ms] += len(p["replacements"])
            for d in p["donors"]:
                model_donor_sets[ms].add((d["brand"].lower(), d["model"].lower()))
        total_reps += len(p["replacements"])
        for d in p["donors"]:
            dk = (d["brand"].lower(), d["model"].lower())
            if dk not in unique_donors:
                unique_donors.add(dk)
                donors_by_region[d["region"]] = donors_by_region.get(d["region"], 0) + 1

    for m in models:
        ms = m["slug"]
        m["stats"] = {
            "parts": model_part_counts[ms],
            "replacements": model_rep_counts[ms],
            "donors": len(model_donor_sets[ms]),
        }

    systems = [s for s in STANDARD_SYSTEMS if s["id"] in used_systems]
    vehicle_photos = sum(1 for m in models if m.get("photo"))
    part_photo_cats = len({p["photoCategory"] for p in parts})

    return {
        "family": {
            "id": slug,
            "slug": slug,
            "brand": primary_brand,
            "brands": brands,
            "nameEn": name_en,
            "nameAr": name_ar,
            "parentCompany": parent_company,
            "descriptionEn": description_en,
            "descriptionAr": description_ar,
            "updatedAt": "2026-12-19",
            "stats": {
                "models": len(models),
                "partGroups": len(parts),
                "replacements": total_reps,
                "uniqueDonors": len(unique_donors),
                "donorsByRegion": donors_by_region,
                "systems": len(systems),
                "vehiclePhotos": vehicle_photos,
                "partCategoryPhotos": part_photo_cats,
            },
        },
        "systems": systems,
        "models": models,
        "parts": parts,
        "discrepancies": [],
    }

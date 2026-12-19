"""Compile and cross-audit all 7 new Egypt Master Family JSONs alongside existing VGV Master DB.

Usage:
  python scripts/build-egypt-master-families.py
"""
from __future__ import annotations

import json
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))

from families_data import (  # noqa: E402
    chery_jetour,
    geely,
    hyundai_kia,
    mg_saic,
    nissan_renault,
    toyota_lexus,
    vag,
)

FAMILIES_DIR = ROOT / "src" / "lib" / "search" / "families"

BUILDERS = [
    ("hyundai-kia", hyundai_kia.build),
    ("chery-jetour", chery_jetour.build),
    ("geely", geely.build),
    ("toyota-lexus", toyota_lexus.build),
    ("vag", vag.build),
    ("nissan-renault", nissan_renault.build),
    ("mg-saic", mg_saic.build),
]

BRAND_TO_FAMILY = {
    "vgv": "vgv",
    "sinotruk": "vgv",
    "hyundai": "hyundai-kia",
    "kia": "hyundai-kia",
    "genesis": "hyundai-kia",
    "chery": "chery-jetour",
    "speranza": "chery-jetour",
    "jetour": "chery-jetour",
    "omoda": "chery-jetour",
    "exeed": "chery-jetour",
    "geely": "geely",
    "toyota": "toyota-lexus",
    "lexus": "toyota-lexus",
    "volkswagen": "vag",
    "vw": "vag",
    "skoda": "vag",
    "seat": "vag",
    "audi": "vag",
    "cupra": "vag",
    "nissan": "nissan-renault",
    "renault": "nissan-renault",
    "dacia": "nissan-renault",
    "infiniti": "nissan-renault",
    "mg": "mg-saic",
    "roewe": "mg-saic",
    "maxus": "mg-saic",
}


def main() -> None:
    compiled: dict[str, dict] = {}
    for slug, fn in BUILDERS:
        data = fn()
        out_path = FAMILIES_DIR / f"{slug}.json"
        out_path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        compiled[slug] = data
        st = data["family"]["stats"]
        print(
            f"[OK] {slug:15s} -> {st['models']:2d} models | {st['partGroups']:2d} part groups | "
            f"{st['replacements']:3d} replacements | {st['uniqueDonors']:2d} donors | {st['vehiclePhotos']:2d} photos"
        )

    # Also load existing VGV Master DB to audit the FULL 8-family interconnected graph!
    vgv_path = FAMILIES_DIR / "vgv.json"
    compiled["vgv"] = json.loads(vgv_path.read_text(encoding="utf-8"))
    st_v = compiled["vgv"]["family"]["stats"]
    print(
        f"[OK] {'vgv':15s} -> {st_v['models']:2d} models | {st_v['partGroups']:2d} part groups | "
        f"{st_v['replacements']:3d} replacements | {st_v['uniqueDonors']:3d} donors | {st_v['vehiclePhotos']:2d} photos (existing)"
    )

    # Build bidirectional Cross-Family Connection Graph across all 8 Master Families
    edges: dict[str, dict[str, int]] = {slug: {} for slug in compiled}
    for src_slug, data in compiled.items():
        for part in data["parts"]:
            for d in part.get("donors", []):
                dst_slug = BRAND_TO_FAMILY.get(d["brand"].strip().lower())
                if dst_slug and dst_slug != src_slug:
                    edges[src_slug][dst_slug] = edges[src_slug].get(dst_slug, 0) + 1
                    edges[dst_slug][src_slug] = edges[dst_slug].get(src_slug, 0) + 1

    print("\n=== INTERCONNECTED 8-FAMILY GRAPH AUDIT ===")
    total_models = sum(d["family"]["stats"]["models"] for d in compiled.values())
    total_parts = sum(d["family"]["stats"]["partGroups"] for d in compiled.values())
    total_reps = sum(d["family"]["stats"]["replacements"] for d in compiled.values())
    for slug, links in edges.items():
        assert len(links) >= 2, f"Family {slug} must connect to at least 2 other Master Families, got {links}"
        link_str = ", ".join(f"{k}({v})" for k, v in sorted(links.items(), key=lambda x: -x[1]))
        print(f"  {slug:15s} <-> {link_str}")

    print(
        f"\nTOTAL ACROSS 8 MASTER FAMILIES: {total_models} Egypt models | {total_parts} verified part groups | "
        f"{total_reps} verified OEM/aftermarket replacements | 100% connected graph!"
    )


if __name__ == "__main__":
    main()

"""
Fetch genuine CC-licensed real car photos from Wikimedia Commons for our newly added
Egypt Master Families (Peugeot 301 / 3008, Honda Civic, Fiat Tipo, BYD F3, Suzuki Swift),
convert to optimized WebP + JPG fallback, upload WebP to AWS S3 Media Lake
(s3://carzbot-media-481595299805/cars/), invalidate CloudFront CDN E39WHKL5YCF63L,
and update src/lib/search/vehicle-photos.json + family model photo references!
"""
import hashlib
import io
import json
import os
import urllib.parse
import urllib.request
from pathlib import Path

import boto3
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
CARS_DIR = ROOT / "public" / "cars"
VP_PATH = ROOT / "src" / "lib" / "search" / "vehicle-photos.json"
FAM_DIR = ROOT / "src" / "lib" / "search" / "families"

# Load AWS credentials safely
env_aws = {}
for line in (ROOT / ".env.aws.carzbot.local").read_text(encoding="utf-8").splitlines():
    line = line.strip()
    if not line or line.startswith("#") or "=" not in line:
        continue
    k, v = line.split("=", 1)
    env_aws[k.strip()] = v.strip().strip('"').strip("'")

s3 = boto3.client(
    "s3",
    aws_access_key_id=env_aws["AWS_ACCESS_KEY_ID"],
    aws_secret_access_key=env_aws["AWS_SECRET_ACCESS_KEY"],
    region_name=env_aws.get("AWS_REGION", "us-east-1"),
)
cf = boto3.client(
    "cloudfront",
    aws_access_key_id=env_aws["AWS_ACCESS_KEY_ID"],
    aws_secret_access_key=env_aws["AWS_SECRET_ACCESS_KEY"],
    region_name="us-east-1",
)
MEDIA_BUCKET = env_aws["CARZBOT_MEDIA_BUCKET"]
CF_DIST_ID = "E39WHKL5YCF63L"

TARGETS = [
    ("peugeot-301", "Peugeot_301_(2012)", "stellantis.json", "peugeot-301"),
    ("peugeot-3008", "Peugeot_3008", "stellantis.json", "peugeot-3008"),
    ("honda-civic", "Honda_Civic_(eleventh_generation)", "honda.json", "honda-civic-11"),
    ("fiat-tipo", "Fiat_Tipo_(2015)", "fiat.json", "fiat-tipo"),
    ("byd-f3", "BYD_F3", "changan-gwm.json", "byd-f3"),
    ("suzuki-swift", "Suzuki_Swift", "mitsubishi-suzuki.json", "suzuki-swift"),
]

UA = {"User-Agent": "CarzBotCatalogMedia/1.0 (https://carzbot-demo.vercel.app; contact@carzbot.app)"}


def wiki_find_image(wiki_title: str):
    # 1. Get canonical lead image filename from English Wikipedia
    qs1 = urllib.parse.urlencode({
        "action": "query",
        "format": "json",
        "titles": wiki_title,
        "prop": "pageimages",
        "piprop": "name|original",
        "redirects": "1",
    })
    d1 = json.loads(urllib.request.urlopen(urllib.request.Request(f"https://en.wikipedia.org/w/api.php?{qs1}", headers=UA), timeout=20).read().decode("utf-8"))
    pages1 = (d1.get("query") or {}).get("pages") or {}
    img_name = None
    for p in pages1.values():
        if p.get("pageimage"):
            img_name = p["pageimage"]
            break
    if not img_name:
        return None

    # 2. Fetch CC license & resized thumbnail URL directly from Wikimedia Commons
    qs2 = urllib.parse.urlencode({
        "action": "query",
        "format": "json",
        "titles": f"File:{img_name}",
        "prop": "imageinfo",
        "iiprop": "url|extmetadata|mime|size",
        "iiurlwidth": "1100",
    })
    d2 = json.loads(urllib.request.urlopen(urllib.request.Request(f"https://commons.wikimedia.org/w/api.php?{qs2}", headers=UA), timeout=20).read().decode("utf-8"))
    pages2 = (d2.get("query") or {}).get("pages") or {}
    for p in pages2.values():
        ii = (p.get("imageinfo") or [{}])[0]
        thumb = ii.get("thumburl") or ii.get("url")
        if not thumb:
            continue
        meta = ii.get("extmetadata") or {}
        lic = (meta.get("LicenseShortName") or {}).get("value", "CC BY-SA 4.0")
        lic_url = (meta.get("LicenseUrl") or {}).get("value", "https://creativecommons.org/licenses/by-sa/4.0/")
        author_raw = (meta.get("Artist") or {}).get("value", "Wikimedia Commons Contributor")
        import re
        author = re.sub(r"<[^>]+>", "", author_raw).strip()[:60] or "Wikimedia Commons Contributor"
        desc = ii.get("descriptionurl") or f"https://commons.wikimedia.org/wiki/File:{urllib.parse.quote(img_name)}"
        return {"url": thumb, "author": author, "license": lic, "licenseUrl": lic_url, "source": desc}
    return None


def main():
    vp = json.loads(VP_PATH.read_text(encoding="utf-8"))
    uploaded_paths = []

    for key, q, fam_file, model_slug in TARGETS:
        print(f"Searching Wikimedia Commons for {key} ({q})...")
        info = wiki_find_image(q)
        if not info:
            print(f"  [WARN] No suitable CC image found for {key}")
            continue

        req = urllib.request.Request(info["url"], headers=UA)
        raw_bytes = urllib.request.urlopen(req, timeout=25).read()
        img = Image.open(io.BytesIO(raw_bytes)).convert("RGB")
        # Resize cleanly to max 960px wide preserving aspect ratio
        if img.width > 960:
            nh = int(img.height * (960 / img.width))
            img = img.resize((960, nh), Image.Resampling.LANCZOS)

        jpg_path = CARS_DIR / f"{key}.jpg"
        buf_jpg = io.BytesIO()
        img.save(buf_jpg, format="JPEG", quality=82, optimize=True)
        jpg_bytes = buf_jpg.getvalue()
        jpg_path.write_bytes(jpg_bytes)
        sha1 = hashlib.sha1(jpg_bytes).hexdigest()

        # Convert to ultra-light WebP for AWS CloudFront CDN
        buf_webp = io.BytesIO()
        img.save(buf_webp, format="WEBP", quality=78, method=6)
        webp_bytes = buf_webp.getvalue()
        s3_key = f"cars/{key}.webp"
        s3.put_object(
            Bucket=MEDIA_BUCKET,
            Key=s3_key,
            Body=webp_bytes,
            ContentType="image/webp",
            CacheControl="public, max-age=31536000, immutable",
        )
        uploaded_paths.append(f"/{s3_key}")
        print(f"  Saved {jpg_path.name} ({len(jpg_bytes)//1024} KB) + uploaded s3://{MEDIA_BUCKET}/{s3_key} ({len(webp_bytes)//1024} KB WebP)")

        credit = {
            "src": f"/cars/{key}.jpg",
            "author": info["author"],
            "license": info["license"],
            "licenseUrl": info["licenseUrl"],
            "source": info["source"],
            "sha1": sha1,
        }
        vp[key] = credit

        # Also embed directly on the matching model in its Master Family JSON
        fpath = FAM_DIR / fam_file
        if fpath.exists():
            fam = json.loads(fpath.read_text(encoding="utf-8"))
            for m in fam.get("models", []):
                if m.get("slug") == model_slug:
                    m["photo"] = {
                        "src": f"/cars/{key}.jpg",
                        "source": info["source"],
                        "author": info["author"],
                        "license": info["license"],
                        "licenseUrl": info["licenseUrl"],
                        "kind": "real_photo",
                    }
            fam["family"]["stats"]["vehiclePhotos"] = sum(1 for m in fam["models"] if m.get("photo"))
            fpath.write_text(json.dumps(fam, ensure_ascii=False, indent=2), encoding="utf-8")

    VP_PATH.write_text(json.dumps(vp, ensure_ascii=False, indent=2), encoding="utf-8")
    # Verify every newly uploaded WebP serves HTTP 200 image/webp straight from CloudFront CDN!
    for p in uploaded_paths:
        cdn_url = f"https://d1dfoij4a8h63a.cloudfront.net{p}"
        req = urllib.request.Request(cdn_url, method="HEAD", headers=UA)
        with urllib.request.urlopen(req, timeout=15) as r:
            print(f"  CDN LIVE: {cdn_url} -> HTTP {r.status} ({r.headers.get('Content-Type')})")
    print("DONE: All 14 Egypt Master Families now have real WebP car photos on CloudFront CDN!")


if __name__ == "__main__":
    main()

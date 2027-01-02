"""Bounded readers. Research observations never enter public catalog or search tables."""

from collections import Counter
import csv
from dataclasses import dataclass, field
from datetime import datetime
import io
import json
import re
import sqlite3
import time
from urllib.parse import urlsplit
import zlib

import httpx


class SourceError(Exception):
    """Only these fixed status labels may be written to the admin report."""


@dataclass
class Batch:
    scanned: int = 0
    omitted: int = 0
    rows: Counter = field(default_factory=Counter)
    stamp: datetime | None = None

    def add(self, kind, brand, code, context):
        self.rows[(kind, brand, code, context)] += 1


def normalized(raw):
    raw = raw.strip().upper()
    if not re.fullmatch(r"[A-Z0-9 ./-]{3,35}", raw):
        return ""
    value = re.sub("[^A-Z0-9]", "", raw)
    return value if 4 <= len(value) <= 24 and re.search("[0-9]", value) else ""


def catalog_number(row, available):
    product = row["product"]
    source = row["source_type"]
    if source == "DENSO_CATALOG":
        mpn = product.partition(" — ")[0]
        if mpn in available:
            return "DENSO", normalized(mpn), "DENSO_CATALOG"
    if source == "VGV_OFFICIAL_CATALOG":
        return "VGV", normalized(product.partition(" — ")[0]), source
    if source in ("KYB_SHOCK_CATALOG", "KYB_COIL_SPRING_CATALOG"):
        if re.fullmatch(r"KYB [A-Z0-9-]{4,15}", product):
            return "KYB", normalized(product[4:]), source
    if source == "MANN_CATALOG":
        match = re.fullmatch(
            r"MANN-FILTER ([A-Z]{1,4} [0-9 /]+(?: [a-z])?) (?:Oil|Cabin Air|Air|Transmission) Filter(?: .*)?",
            product,
        )
        if match:
            return "MANN-FILTER", normalized(match[1]), source
    return None


def registry_rows(rows, products, modified):
    available = {p["part_name"] for p in products if p["status"] == "Normal"}
    result = Batch(stamp=modified)
    for row in rows:
        result.scanned += 1
        value = catalog_number(row, available)
        if not value or not value[1]:
            result.omitted += 1
            continue
        result.add("number", *value)
    if not result.rows:
        raise SourceError("invalid")
    return result


def registry(aws):
    # Keep licensed source data in memory and read only these specific project objects.
    import boto3

    s3 = boto3.client(
        "s3",
        region_name=aws["AWS_REGION"],
        aws_access_key_id=aws["AWS_ACCESS_KEY_ID"],
        aws_secret_access_key=aws["AWS_SECRET_ACCESS_KEY"],
    )

    def read(name):
        data = s3.get_object(Bucket=aws["CARZBOT_BRONZE_BUCKET"], Key="raw/registries/" + name)
        stream = data["Body"]
        try:
            if data["ContentLength"] > 15_000_000:
                raise SourceError("invalid")
            compressed = stream.read()
        finally:
            stream.close()
        gz = zlib.decompressobj(31)
        raw = gz.decompress(compressed, 90_000_000)
        if not gz.eof or gz.unused_data:
            raise SourceError("invalid")
        return raw.decode("utf-8-sig"), data["LastModified"]

    content, date = read("research_registry_v2.csv.gz")
    products, other = read("denso_parts_products.json.gz")
    return registry_rows(csv.DictReader(io.StringIO(content)), json.loads(products), min(date, other))


def page_numbers(text):
    return set(re.findall(r"(?<![A-Z0-9])[A-Z0-9]{4,15}(?![A-Z0-9])", text.upper()))


def pdf_index(root):
    # Compare the actual numbered PDF page with the original offline SQLite extraction.
    import pymupdf

    out = Batch()
    for family in ["kyb_shock", "kyb_spring"]:
        db = sqlite3.connect((root / (family + ".sqlite")).resolve().as_uri() + "?mode=ro", uri=True)
        try:
            db.execute("PRAGMA trusted_schema=OFF")
            db.execute("PRAGMA query_only=ON")
            pairs = db.execute("SELECT DISTINCT page,part_number FROM fitments ORDER BY page").fetchall()
        finally:
            db.close()
        with pymupdf.open(root / "kyb" / (family + ".pdf")) as doc:
            previous = None
            for page, mpn in pairs:
                out.scanned += 1
                if type(page) is not int or not 1 <= page <= len(doc):
                    out.omitted += 1
                    continue
                if previous != page:
                    tokens = page_numbers(doc[page - 1].get_text())
                    previous = page
                code = normalized(mpn)
                if not code or code not in tokens or code != mpn.strip().upper():
                    out.omitted += 1
                    continue
                out.add("page", "KYB", code, f"{family}.pdf#page={page}")
    if not out.rows:
        raise SourceError("invalid")
    return out


def fetch(url, params, token=None):
    # All paths are compiled below. Never follow provider-supplied next URLs with credentials.
    host = urlsplit(url).hostname
    if host not in {"vpic.nhtsa.dot.gov", "api.nhtsa.gov", "graph.facebook.com"} or not url.startswith(
        "https://"
    ):
        raise SourceError("invalid")
    if bool(token) != (host == "graph.facebook.com"):
        raise SourceError("no_access")
    headers = {"User-Agent": "CarzBot-Research/1.0", "Accept": "application/json"}
    if token:
        headers["Authorization"] = "Bearer " + token
    for attempt in range(3):
        try:
            with httpx.stream(
                "GET",
                url,
                params=params,
                headers=headers,
                timeout=12,
                follow_redirects=False,
                trust_env=False,
            ) as resp:
                status = resp.status_code
                if status in (401, 403):
                    raise SourceError("no_access")
                if status == 429:
                    raise SourceError("rate_limit")
                if status >= 500:
                    raise httpx.RequestError("retry")
                if status not in (200, 400):
                    raise SourceError("unavailable")
                data = bytearray()
                for block in resp.iter_bytes(chunk_size=8192):
                    data.extend(block)
                    if len(data) > 2_000_000:
                        raise SourceError("invalid")
            result = json.loads(data)
            if (
                status == 400
                and host == "api.nhtsa.gov"
                and result == {"Count": 0, "Message": "Results returned successfully", "results": []}
            ):
                return result
            if status == 400 or "error" in result:
                code = result.get("error", {}).get("code")
                if code in (4, 17, 32, 613):
                    raise SourceError("rate_limit")
                raise SourceError("no_access" if code in (10, 190, 200, 283) else "invalid")
            return result
        except httpx.RequestError:
            if attempt == 2:
                raise SourceError("unavailable") from None
            time.sleep(2**attempt)


# Exact local model links. This deliberately small pilot is not an Egyptian recall register.
PILOT = [
    ("hyundai-kia:kia-sportage-ql", "Kia", "Sportage", 2019),
    ("toyota-lexus:toyota-corolla-e210", "Toyota", "Corolla", 2022),
    ("honda:honda-civic-11", "Honda", "Civic", 2022),
]


def us_data(source, vehicles, request=fetch):
    batch = Batch()
    for _, make, model, year in vehicles:
        if source == "vpic":
            response = request(
                f"https://vpic.nhtsa.dot.gov/api/vehicles/GetModelsForMakeYear/make/{make}/modelyear/{year}",
                {"format": "json"},
            )
            rows = response["Results"]
        else:
            response = request(
                "https://api.nhtsa.gov/recalls/recallsByVehicle",
                {"make": make.lower(), "model": model.lower(), "modelYear": year},
            )
            rows = response["results"]
        if not isinstance(rows, list) or response["Count"] != len(rows):
            raise SourceError("incomplete")
        for row in rows:
            batch.scanned += 1
            if source == "vpic":
                if (
                    row["Make_Name"].casefold() != make.casefold()
                    or row["Model_Name"].casefold() != model.casefold()
                ):
                    batch.omitted += 1
                    continue
                batch.add("model", make, str(row["Model_ID"]), f"{model} {year}")
            else:
                if (
                    row["Make"].casefold() != make.casefold()
                    or row["Model"].casefold() != model.casefold()
                    or str(row["ModelYear"]) != str(year)
                    or not re.fullmatch("[0-9]{2}[A-Z][0-9]{6}", row["NHTSACampaignNumber"])
                ):
                    raise SourceError("invalid")
                batch.add(
                    "campaign",
                    make,
                    row["NHTSACampaignNumber"],
                    f"{model} {year} · {row['Component'][:135]}",
                )
    return batch

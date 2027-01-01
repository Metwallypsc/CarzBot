"""Deterministic checks at the bronze file and normalized link boundaries."""
import hashlib
import json
import os
import tempfile
from pathlib import Path


def digest(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def refresh_file(s3, bucket: str, key: str, target: Path) -> bool:
    """Reuse only an intact object matching the remote version or ETag."""
    head = s3.head_object(Bucket=bucket, Key=key)
    identity = [bucket, key, head.get("VersionId"), head["ETag"], head["ContentLength"]]
    manifest = target.with_suffix(target.suffix + ".manifest")
    if target.is_file() and manifest.is_file():
        try:
            saved = json.loads(manifest.read_text("utf8"))
            if saved["identity"] == identity and saved["sha256"] == digest(target):
                return False
        except (OSError, KeyError, ValueError, TypeError):
            pass
    with tempfile.TemporaryDirectory(dir=target.parent) as workspace:
        candidate = Path(workspace) / "payload"
        s3.download_file(bucket, key, str(candidate))
        if not candidate.stat().st_size or candidate.stat().st_size != head["ContentLength"]:
            raise ValueError("Truncated or empty catalog input")
        if s3.head_object(Bucket=bucket, Key=key)["ETag"] != head["ETag"]:
            raise ValueError("Source changed mid-transfer")
        if key.endswith(".json"):
            if not isinstance(json.loads(candidate.read_text("utf8")), (list, dict)):
                raise ValueError("Invalid JSON collection")
        elif key.endswith(".sqlite"):
            with candidate.open("rb") as stream:
                if stream.read(16) != b"SQLite format 3\x00":
                    raise ValueError("Invalid SQLite header")
        elif key.endswith(".gz"):
            with candidate.open("rb") as stream:
                if stream.read(2) != b"\x1f\x8b":
                    raise ValueError("Invalid gzip header")
        metadata = Path(workspace) / "metadata"
        metadata.write_text(json.dumps({"identity": identity, "sha256": digest(candidate)}), encoding="utf8")
        os.replace(candidate, target)
        os.replace(metadata, manifest)
    return True


def engine_codes(entries):
    values = [e.get("code") if isinstance(e, dict) else e for e in entries]
    return list(dict.fromkeys(v.strip() for v in values if isinstance(v, str) and v.strip()))


def clean_links(numbers, fitments):
    """Match database uniqueness keys, never merge across groups or fitment roles."""
    unique_numbers, unique_fits = {}, {}
    rejected = duplicates = 0
    for row in numbers:
        if not all(isinstance(row[i], str) and row[i].strip() for i in (0, 1, 2, 3, 4)):
            rejected += 1
            continue
        key = (row[0], row[1], row[3], row[4])
        duplicates += int(key in unique_numbers)
        unique_numbers.setdefault(key, row)
    for row in fitments:
        first, last = row[5:7]
        if (not all(isinstance(row[i], str) and row[i].strip() for i in (0, 2, 3, 12))
                or any(y is not None and (not isinstance(y, int) or not 1900 <= y <= 2100) for y in (first, last))
                or (first is not None and last is not None and first > last)):
            rejected += 1
            continue
        key = (row[0], row[2], row[3], row[4], row[12])
        if key in unique_fits:
            duplicates += 1
            if (unique_fits[key][13] or 0) >= (row[13] or 0):
                continue
        unique_fits[key] = row
    return list(unique_numbers.values()), list(unique_fits.values()), {
        "received": len(numbers) + len(fitments),
        "rejected": rejected, "duplicates": duplicates,
        "accepted": len(unique_numbers) + len(unique_fits),
    }

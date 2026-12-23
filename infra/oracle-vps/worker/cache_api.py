"""
CarzBot Internal Cache & Health API (runs behind Caddy HTTPS on Oracle VPS).
Gives Vercel Next.js serverless functions low-latency HTTP access to Oracle Redis
(for per-IP rate limiting + 30-day VIN decode caching) without raw TCP pool leaks.
"""
import os
import json
from typing import Any, Optional

import redis
from fastapi import FastAPI, Header, HTTPException
from pydantic import BaseModel

INTERNAL_API_KEY = os.environ.get("CARZBOT_INTERNAL_API_KEY", "")
REDIS_HOST = os.environ.get("REDIS_HOST", "redis")
REDIS_PORT = int(os.environ.get("REDIS_PORT", "6379"))
REDIS_PASSWORD = os.environ.get("REDIS_PASSWORD", "")

r = redis.Redis(
    host=REDIS_HOST,
    port=REDIS_PORT,
    password=REDIS_PASSWORD,
    decode_responses=True,
    socket_connect_timeout=2,
    socket_timeout=2,
)

app = FastAPI(title="CarzBot Internal Bridge", docs_url=None, redoc_url=None)


def _check_auth(x_carzbot_key: Optional[str]) -> None:
    if not INTERNAL_API_KEY or x_carzbot_key != INTERNAL_API_KEY:
        raise HTTPException(status_code=401, detail="Unauthorized")


class SetPayload(BaseModel):
    key: str
    value: Any
    ex: Optional[int] = 2592000  # default 30 days


class RateLimitPayload(BaseModel):
    key: str
    limit: int = 30
    window_sec: int = 60


@app.get("/health")
def health():
    pong = r.ping()
    return {"ok": bool(pong), "service": "carzbot-bridge"}


@app.get("/kv")
def kv_get(key: str, x_carzbot_key: Optional[str] = Header(default=None)):
    _check_auth(x_carzbot_key)
    raw = r.get(key)
    if raw is None:
        return {"hit": False, "value": None}
    try:
        return {"hit": True, "value": json.loads(raw)}
    except Exception:
        return {"hit": True, "value": raw}


@app.post("/kv")
def kv_set(payload: SetPayload, x_carzbot_key: Optional[str] = Header(default=None)):
    _check_auth(x_carzbot_key)
    serialized = payload.value if isinstance(payload.value, str) else json.dumps(payload.value, ensure_ascii=False)
    r.set(payload.key, serialized, ex=payload.ex)
    return {"ok": True}


@app.post("/ratelimit")
def ratelimit(payload: RateLimitPayload, x_carzbot_key: Optional[str] = Header(default=None)):
    _check_auth(x_carzbot_key)
    pipe = r.pipeline()
    pipe.incr(payload.key)
    pipe.ttl(payload.key)
    count, ttl = pipe.execute()
    if count == 1 or ttl < 0:
        r.expire(payload.key, payload.window_sec)
        ttl = payload.window_sec
    allowed = int(count) <= payload.limit
    return {
        "allowed": allowed,
        "count": int(count),
        "limit": payload.limit,
        "remaining": max(0, payload.limit - int(count)),
        "reset_sec": int(ttl),
    }

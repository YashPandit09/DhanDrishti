"""Live proxies for Open-Meteo, MET Norway and data.gov.in (Agmarknet) mandi prices.

All are reached only with allow-listed parameters (a known district centroid, a known
commodity), and responses are cached, so the number of upstream calls is bounded no matter how
much traffic the app receives. API keys never leave the server.
"""

from __future__ import annotations

import asyncio
import json
import logging
import math
import sqlite3
import time
from collections.abc import Awaitable, Callable
from contextlib import closing
from datetime import UTC, date, datetime, timedelta
from pathlib import Path
from typing import Any

import httpx

log = logging.getLogger(__name__)

OPEN_METEO_URL = "https://api.open-meteo.com/v1/forecast"
MET_NORWAY_URL = "https://api.met.no/weatherapi/locationforecast/2.0/complete"
MET_NORWAY_TTL = 3 * 3600  # Minimum recommended refetch interval outside the Nordic region.
AGMARKNET_URL = "https://api.data.gov.in/resource/9ef84268-d588-465a-a308-a864a43d0070"
USER_AGENT = "DhanDrishti/1.0 (+https://github.com/YashPandit09/DhanDrishti)"

# Agmarknet commodity names (as published) offered in the app.
COMMODITIES = {
    "paddy": "Paddy(Dhan)(Common)",
    "rice": "Rice",
    "maize": "Maize",
    "green-gram": "Green Gram (Moong)(Whole)",
    "black-gram": "Black Gram (Urd Beans)(Whole)",
    "groundnut": "Groundnut",
    "mustard": "Mustard",
    "potato": "Potato",
    "onion": "Onion",
    "tomato": "Tomato",
    "brinjal": "Brinjal",
}


class UpstreamError(Exception):
    """An upstream service failed or returned something unusable."""


class RequestRejected(UpstreamError):
    """An upstream 4xx should not be retried immediately."""


class TTLCache:
    """Async-safe TTL cache with one in-flight fetch per key (no thundering herd)."""

    def __init__(self, max_entries: int = 1024) -> None:
        self._data: dict[tuple, tuple[float, Any]] = {}
        self._locks: dict[tuple, asyncio.Lock] = {}
        self.max_entries = max_entries

    async def get_or_fetch(
        self, key: tuple, ttl: float | Callable[[Any], float], fetch: Callable[[], Awaitable[Any]]
    ) -> Any:
        hit = self._data.get(key)
        if hit and hit[0] > time.monotonic():
            return hit[1]
        lock = self._locks.setdefault(key, asyncio.Lock())
        async with lock:
            hit = self._data.get(key)
            if hit and hit[0] > time.monotonic():
                return hit[1]
            value = await fetch()
            if len(self._data) >= self.max_entries:
                self._data.clear()
            self._data[key] = (time.monotonic() + (ttl(value) if callable(ttl) else ttl), value)
            return value


class SQLiteTTLCache:
    """Optional second-level cache. An ephemeral volume lasts only as long as its host."""

    def __init__(self, db_path: Path) -> None:
        self.path = db_path

    def _connect(self):
        self.path.parent.mkdir(parents=True, exist_ok=True)
        return sqlite3.connect(self.path, timeout=0.5)

    def get(self, key: str, max_age: float) -> tuple[dict, float] | None:
        try:
            if not self.path.is_file():
                return None
            with closing(self._connect()) as conn:
                row = conn.execute("SELECT payload, saved FROM weather WHERE key=?", (key,)).fetchone()
            if row and 0 <= (age := time.time() - row[1]) <= max_age:
                value = json.loads(row[0])
                if isinstance(value, dict) and value.get("days") and value.get("fetched_at"):
                    return value, age
        except (OSError, sqlite3.Error, ValueError, TypeError):
            log.warning("Weather cache read skipped")
        return None

    def set(self, key: str, value: dict) -> None:
        try:
            with closing(self._connect()) as conn, conn:
                conn.execute("CREATE TABLE IF NOT EXISTS weather(key TEXT PRIMARY KEY, payload TEXT, saved REAL)")
                conn.execute("INSERT OR REPLACE INTO weather VALUES(?,?,?)", (key, json.dumps(value), time.time()))
        except (OSError, sqlite3.Error):
            log.warning("Weather cache write skipped")


class LiveServices:
    def __init__(
        self,
        client: httpx.AsyncClient,
        api_key: str | None,
        weather_ttl: int,
        market_ttl: int,
        weather_path: Path,
        stale_seconds: int,
    ) -> None:
        self.client = client
        self.api_key = api_key
        self.weather_ttl = weather_ttl
        self.market_ttl = market_ttl
        self.cache = TTLCache()
        self.weather_cache = SQLiteTTLCache(weather_path)
        self.stale_seconds = stale_seconds

    async def weather(self, lat: float, lon: float) -> dict:
        cache_key = f"weather:{round(lat, 3)}:{round(lon, 3)}"

        def ttl(value: dict) -> int:
            return max(self.weather_ttl, MET_NORWAY_TTL) if value.get("provider") == "met-no" else self.weather_ttl

        max_age = max(self.weather_ttl, MET_NORWAY_TTL) + self.stale_seconds
        cached = await asyncio.to_thread(self.weather_cache.get, cache_key, max_age)
        if cached and cached[1] < ttl(cached[0]):
            return cached[0]

        async def download() -> dict:
            params = {
                "latitude": f"{lat:.4f}",
                "longitude": f"{lon:.4f}",
                "daily": ",".join(
                    [
                        "precipitation_sum",
                        "precipitation_probability_max",
                        "temperature_2m_max",
                        "temperature_2m_min",
                        "wind_speed_10m_max",
                    ]
                ),
                "timezone": "Asia/Kolkata",
                "forecast_days": "7",
            }
            data = await self._get_json(OPEN_METEO_URL, params)
            daily = data.get("daily")
            if not isinstance(daily, dict) or not isinstance(daily.get("time"), list) or not daily["time"]:
                raise UpstreamError("unexpected weather response")
            days = []
            for i, day in enumerate(daily["time"]):
                try:
                    date.fromisoformat(day)
                except (TypeError, ValueError) as exc:
                    raise UpstreamError("invalid weather date") from exc
                days.append(
                    {
                        "date": day,
                        "rain_mm": _pick(daily, "precipitation_sum", i),
                        "rain_probability_pct": _pick(daily, "precipitation_probability_max", i),
                        "tmax_c": _pick(daily, "temperature_2m_max", i),
                        "tmin_c": _pick(daily, "temperature_2m_min", i),
                        "wind_max_kmh": _pick(daily, "wind_speed_10m_max", i),
                    }
                )
            return {
                "days": days,
                "provider": "open-meteo",
                "source": "Open-Meteo.com (CC BY 4.0)",
                "fetched_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
            }

        async def fetch() -> dict:
            try:
                async with asyncio.timeout(5):
                    try:
                        result = await download()
                    except RequestRejected:
                        raise
                    except UpstreamError:
                        await asyncio.sleep(0.25)
                        result = await download()
            except (UpstreamError, TimeoutError):
                data = await self._get_json(MET_NORWAY_URL, {"lat": f"{lat:.4f}", "lon": f"{lon:.4f}"})
                result = {
                    "days": _met_days(data),
                    "provider": "met-no",
                    "source": "MET Norway (CC BY 4.0), aggregated from 05:30 IST",
                    "fetched_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
                }
            await asyncio.to_thread(self.weather_cache.set, cache_key, result)
            return result

        try:
            return await self.cache.get_or_fetch((cache_key,), ttl, fetch)
        except UpstreamError:
            if cached and self.stale_seconds and cached[1] <= ttl(cached[0]) + self.stale_seconds:
                return {**cached[0], "stale": True}
            raise

    async def market_prices(self, district_name: str, commodity_key: str) -> dict:
        if not self.api_key:
            raise UpstreamError("market prices not configured")
        commodity = COMMODITIES[commodity_key]

        async def fetch() -> dict:
            params = {
                "api-key": self.api_key,
                "format": "json",
                "limit": "100",
                "filters[state]": "Odisha",
                "filters[commodity]": commodity,
            }
            data = await self._get_json(AGMARKNET_URL, params)
            records = data.get("records")
            if not isinstance(records, list):
                raise UpstreamError("unexpected market response")
            rows = [_market_row(r) for r in records if isinstance(r, dict)]
            rows = [r for r in rows if r is not None]
            return {
                "commodity": commodity,
                "rows": rows,
                "source": "Agmarknet via data.gov.in (Government Open Data License - India)",
                "fetched_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
            }

        # One statewide request per commodity. Filter after reading the shared
        # result so switching districts never returns the previous district's prices.
        result = await self.cache.get_or_fetch(("market", commodity_key), self.market_ttl, fetch)
        rows = result["rows"]
        return {
            "commodity": result["commodity"],
            "source": result["source"],
            "fetched_at": result["fetched_at"],
            "district_markets": [r for r in rows if r["district"].lower() == district_name.lower()],
            "state_markets": rows[:25],
        }

    async def _get_json(self, url: str, params: dict[str, str]) -> dict:
        try:
            resp = await self.client.get(url, params=params)
        except httpx.HTTPError as exc:
            log.warning("upstream request failed: %s", type(exc).__name__)
            raise UpstreamError("upstream unavailable") from exc
        if resp.status_code != 200:
            log.warning("upstream %s returned HTTP %s", url.split("/")[2], resp.status_code)
            if 400 <= resp.status_code < 500:
                raise RequestRejected("upstream request rejected")
            raise UpstreamError("upstream error")
        try:
            data = resp.json()
        except ValueError as exc:
            raise UpstreamError("invalid upstream JSON") from exc
        if not isinstance(data, dict):
            raise UpstreamError("invalid upstream payload")
        return data


def _met_days(data: dict) -> list[dict]:
    """Aggregate four non-overlapping 6h periods per UTC day (05:30 to 05:30 IST)."""
    try:
        periods = {}
        for point in data["properties"]["timeseries"]:
            stamp = datetime.fromisoformat(point["time"])
            if stamp.tzinfo != UTC or stamp.minute or stamp.second or stamp.hour % 6:
                continue
            if "next_6_hours" in point["data"]:
                periods[stamp] = point["data"]["next_6_hours"]["details"]
        start = min(t for t in periods if t.hour == 0)
        days = []
        for i in range(7):
            day = start + timedelta(days=i)
            slots = [periods[day + timedelta(hours=h)] for h in (0, 6, 12, 18)]
            for slot in slots:
                for key in ("precipitation_amount", "air_temperature_min", "air_temperature_max"):
                    if type(slot[key]) not in (int, float) or not math.isfinite(slot[key]):
                        raise ValueError
                if slot["precipitation_amount"] < 0 or slot["air_temperature_min"] > slot["air_temperature_max"]:
                    raise ValueError
            days.append(
                {
                    "date": day.date().isoformat(),
                    "rain_mm": round(sum(s["precipitation_amount"] for s in slots), 2),
                    "tmax_c": max(s["air_temperature_max"] for s in slots),
                    "tmin_c": min(s["air_temperature_min"] for s in slots),
                    "rain_probability_pct": None,
                    "wind_max_kmh": None,
                }
            )
        return days
    except (KeyError, ValueError, TypeError, OverflowError) as exc:
        raise UpstreamError("incomplete MET Norway forecast") from exc


def _pick(daily: dict, key: str, i: int):
    values = daily.get(key) or []
    value = values[i] if isinstance(values, list) and i < len(values) else None
    if value is not None and (type(value) not in (int, float) or not math.isfinite(value)):
        raise UpstreamError("invalid weather measurement")
    return value


def _market_row(r: dict) -> dict | None:
    try:
        return {
            "market": str(r.get("market", "")).strip(),
            "district": str(r.get("district", "")).strip(),
            "variety": str(r.get("variety", "")).strip(),
            "arrival_date": str(r.get("arrival_date", "")).strip(),
            "min_price": float(r["min_price"]),
            "max_price": float(r["max_price"]),
            "modal_price": float(r["modal_price"]),
        }
    except (KeyError, TypeError, ValueError):
        return None


def make_client(timeout: float, transport: httpx.AsyncBaseTransport | None = None) -> httpx.AsyncClient:
    return httpx.AsyncClient(
        timeout=httpx.Timeout(timeout),
        headers={"User-Agent": USER_AGENT, "Accept": "application/json"},
        follow_redirects=False,
        transport=transport,
        limits=httpx.Limits(max_connections=20, max_keepalive_connections=10),
    )

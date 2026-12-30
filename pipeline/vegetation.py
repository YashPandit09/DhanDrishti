"""Build optional, late-season MODIS context. Never used in model fitting."""

import json
from datetime import date, datetime, timedelta
from statistics import median

from . import config
from .fetch import _download

URL = "https://modis.ornl.gov/rst/api/v1/MOD13Q1/subset"
BANDS = ("NDVI", "EVI", "pixel_reliability")


def summarize(payload: dict, year: int) -> list[dict]:
    """Report paired, good-quality pixels only for three 16-day composites."""
    result = []
    for ordinal in (273, 289, 305):
        records = [r for r in payload["subset"] if r["modis_date"] == f"A{year}{ordinal}"]
        bands = {r["band"].removeprefix("250m_16_days_"): r for r in records}
        ndvi, evi, reliability = [bands[name]["data"] for name in BANDS]
        if len(ndvi) != payload["nrows"] * payload["ncols"]:
            raise ValueError("Unexpected MODIS grid")
        valid = [
            (n, e)
            for n, e, q in zip(ndvi, evi, reliability, strict=True)
            if q == 0 and -2000 <= n <= 10000 and -2000 <= e <= 10000
        ]
        start = date(year, 1, 1) + timedelta(days=ordinal - 1)
        processed = max(datetime.strptime(bands[b]["proc_date"][:7], "%Y%j").date() for b in BANDS)
        result.append(
            {
                "end": (start + timedelta(days=15)).isoformat(),
                "processed": processed.isoformat(),
                "pixels": len(valid),
                "ndvi": round(median(n for n, _ in valid) * 0.0001, 4) if valid else None,
                "evi": round(median(e for _, e in valid) * 0.0001, 4) if valid else None,
            }
        )
    return result


def main():
    districts = json.loads((config.PROCESSED / "districts.json").read_text(encoding="utf-8"))
    output = {}
    for d in districts:
        slug = d["slug"]
        rows = []
        for year in (2025, 2026):
            path = _download(
                URL,
                config.RAW / "modis" / f"{slug}-{year}.json",
                params={
                    "latitude": d["lat"],
                    "longitude": d["lon"],
                    "startDate": f"A{year}273",
                    "endDate": f"A{year}305",
                    "kmAboveBelow": 1,
                    "kmLeftRight": 1,
                },
            )
            payload = json.loads(path.read_text(encoding="utf-8"))
            if (payload["latitude"], payload["longitude"]) != (d["lat"], d["lon"]):
                raise ValueError(f"Wrong location for {slug}")
            rows.extend(summarize(payload, year))
        output[slug] = rows
    (config.ROOT / "frontend" / "src" / "vegetation.json").write_text(
        json.dumps(output, indent=2) + "\n", encoding="utf-8"
    )


if __name__ == "__main__":
    main()

import json

from pipeline import config
from pipeline.vegetation import summarize


def test_vegetation_masks_bad_pixels_and_out_of_range_indices():
    rows = [
        {"band": "250m_16_days_" + name, "data": values, "modis_date": f"A2026{day}", "proc_date": "2026323165207"}
        for day in (273, 289, 305)
        for name, values in {
            "NDVI": [5000, 6000, -3000, 2000],
            "EVI": [1000, 7000, 5000, 20000],
            "pixel_reliability": [0, 1, 0, 0],
        }.items()
    ]
    summary = summarize({"subset": rows, "nrows": 1, "ncols": 4}, 2026)
    assert summary[-1] == {"end": "2026-11-16", "processed": "2026-11-19", "pixels": 1, "ndvi": 0.5, "evi": 0.1}
    for row in rows:
        if row["band"].endswith("reliability"):
            row["data"] = [3] * 4
    assert summarize({"subset": rows, "nrows": 1, "ncols": 4}, 2026)[0]["ndvi"] is None


def test_district_context_matches_the_master_table():
    source = config.ROOT / "frontend" / "src"
    sat = json.loads((source / "vegetation.json").read_text())
    water = json.loads((source / "water.json").read_text())
    assert set(sat) == set(water["paddy2023"]) == set(config.BY_SLUG)
    assert sum(water["paddy2023"].values()) == 2015570
    for series in sat.values():
        assert len(series) == 6
        for row in series:
            assert row["processed"] >= row["end"]
            assert all(-0.2 <= row[k] <= 1 if row["pixels"] else row[k] is None for k in ["ndvi", "evi"])

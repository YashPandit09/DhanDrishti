import json

import pandas as pd
import pytest

from pipeline import config
from pipeline.monitor import freeze, rain_drift, score_frozen


def test_frozen_batch_requires_complete_official_yields_and_cannot_be_replaced(tmp_path):
    payload = json.loads((config.PROCESSED / "forecasts.json").read_text())
    payload["forecasts"] = [
        dict(
            district_slug=d.slug,
            year=2030,
            lead="Oct",
            forecast_t_ha=2.5,
            trend_t_ha=2,
            lo80=2,
            hi80=3,
            lo90=1.9,
            hi90=3.1,
        )
        for d in config.DISTRICTS
    ]
    freeze(payload, tmp_path)
    freeze(payload, tmp_path)
    batch = pd.read_csv(next(tmp_path.glob("*.csv")))
    target = batch[["district_slug", "year"]].assign(yield_t_ha=2.5)
    assert not score_frozen(batch, target.iloc[:-1])
    scores = score_frozen(batch, target)
    assert len(scores) == 1 and "0.000 | +100.0% | 100%" in scores[0]
    payload["forecasts"][0]["forecast_t_ha"] = 3
    with pytest.raises(FileExistsError):
        freeze(payload, tmp_path)


def test_drift_compares_same_months_and_requires_complete_history():
    frame = pd.DataFrame(
        [(d.slug, y, m, 10.0) for y in range(2015, 2027) for d in config.DISTRICTS for m in (6, 7, 8)],
        columns=["district_slug", "year", "month", "prcp"],
    )
    frame.loc[(frame.year == 2025) & (frame.month == 8) & (frame.district_slug == "puri"), "prcp"] = 500.0
    assert rain_drift(frame, 2025, 7) == []
    assert rain_drift(frame, 2025, 8) == ["puri"]
    with pytest.raises(ValueError, match="Missing"):
        rain_drift(frame.iloc[1:], 2025, 7)

"""Cross-check the deployable snapshot without fetching or refitting anything."""

import json

import pandas as pd
import pytest

from pipeline import config, report
from pipeline.train import state_level


def test_published_scores_reconstruct_from_rounded_predictions():
    data = config.PROCESSED
    card = json.loads((data / "evaluation.json").read_text())
    assert (config.ROOT / "docs/MODEL_CARD.md").read_text(encoding="utf-8") == report.render(card)
    bt = pd.read_csv(data / "backtest.csv").rename(columns={"trend": "trend_ref"})
    test = bt[bt.year.isin(config.TEST_YEARS)]
    state = state_level(test, pd.read_csv(data / "kharif_rice.csv"))
    assert not test.duplicated(["year", "lead", "district_slug"]).any()
    for lead in config.LEAD_MONTHS:
        g = test[test.lead == lead]
        assert len(g) == len(config.TEST_YEARS) * len(config.DISTRICTS)
        for rows, key in [(g, "test_by_lead"), (state[state.lead == lead], "state_test_by_lead")]:
            skill = 1 - ((rows.forecast - rows.actual) ** 2).sum() / ((rows.trend_ref - rows.actual) ** 2).sum()
            assert skill == pytest.approx(card["chosen"][key][lead]["skill_vs_trend"], abs=0.0002)
        for level in ("80", "90"):
            coverage = g.actual.between(g["lo" + level], g["hi" + level]).mean()
            assert coverage == pytest.approx(card["chosen"]["coverage"][lead][level]["coverage"], abs=1 / len(g))


def test_weather_normals_use_only_earlier_observations_in_export():
    frame = pd.read_csv(config.PROCESSED / "weather_monthly.csv")
    for _, group in frame.groupby(["district_slug", "month"]):
        ts = group.set_index("year").prcp
        prior = (
            ts.reindex(range(ts.index.min(), ts.index.max() + 1))
            .shift()
            .rolling(config.NORMAL_WINDOW, min_periods=1)
            .mean()
        )
        # Rain and its normal are rounded independently to 0.1 mm in the CSV.
        pd.testing.assert_series_equal(
            prior.reindex(ts.index), group.set_index("year").prcp_normal, check_names=False, atol=0.100001, rtol=0
        )

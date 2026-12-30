import pandas as pd

from pipeline.features import climatology, monthly_table


def test_normal_never_uses_current_future_incomplete_or_expired_months():
    idx = pd.date_range("1991-01-01", "2024-12-31")
    frame = pd.DataFrame(1.0, index=idx, columns=["prcp", "tmax", "tmin", "srad", "gwet", "rh"])
    frame.loc[(idx.year < 1993) | (idx.year >= 2023) | (idx.year == 2012), "prcp"] = 999.0
    frame.loc["2012-07-31", "prcp"] = float("nan")
    normal = climatology(monthly_table(frame), 2023)
    assert normal.loc[7, "prcp"] == 31

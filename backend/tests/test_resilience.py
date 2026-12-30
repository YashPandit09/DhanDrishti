import sqlite3


def test_intervals_and_limits(client):
    assert client.get("/api/districts/puri/error-analysis/2011").json()["within_80_percent"] is None
    rows = client.get("/api/districts/puri/error-analysis?limit=50").json()["worst_misses"]
    assert next(r for r in rows if r["year"] == 2011)["within_80_percent"] is None
    assert client.get("/api/districts/puri/error-analysis?limit=-1").status_code == 422


def test_fallback_is_labelled_and_expires(client_factory, upstream, tmp_path):
    db = tmp_path / "weather.db"
    url = "/api/live/weather/cuttack"
    with client_factory() as client:
        original = client.get(url).json()
    upstream.fail = True
    with sqlite3.connect(db) as conn:
        conn.execute("UPDATE weather SET saved=saved-2400")
    with client_factory() as client:
        assert client.get(url).json() == {**original, "stale": True}
    assert len(upstream.calls) == 3
    with sqlite3.connect(db) as conn:
        conn.execute("UPDATE weather SET saved=saved-86400")
    with client_factory() as client:
        assert client.get(url).status_code == 502


def test_unwritable_cache_does_not_break_weather(client_factory, tmp_path):
    with client_factory(weather_cache_path=tmp_path) as client:
        assert client.get("/api/live/weather/puri").status_code == 200


def test_market_cache_filters_each_district(client_factory, upstream):
    with client_factory(data_gov_in_api_key="placeholder") as client:
        url = "/api/live/market-prices/"
        assert client.get(url + "cuttack?commodity=paddy").json()["district_markets"]
        assert client.get(url + "puri?commodity=paddy").json()["district_markets"] == []
    assert len(upstream.calls) == 1


def test_malformed_weather_retries_before_caching(client, upstream, monkeypatch):
    import httpx

    original = type(upstream).__call__
    calls = []

    def flaky(self, request):
        calls.append(request)
        if len(calls) == 1:
            return httpx.Response(200, json={"daily": {"time": ["bad-date"]}})
        return original(self, request)

    monkeypatch.setattr(type(upstream), "__call__", flaky)
    for _ in range(2):
        assert client.get("/api/live/weather/puri").json()["days"][0]["rain_mm"] == 1.2
    assert len(calls) == 2


def test_market_request_does_not_log_query_credentials(client_factory, caplog):
    import logging

    key = "local-audit-placeholder"
    with caplog.at_level(logging.INFO), client_factory(data_gov_in_api_key=key) as client:
        assert client.get("/api/live/market-prices/puri").status_code == 200
    assert key not in caplog.text


def test_historical_rain_anomaly_respects_forecast_cutoff(client):
    for month, lead in enumerate(("Jul", "Aug", "Sep", "Oct", "Nov"), 7):
        row = client.get(f"/api/districts/puri/error-analysis/2019?lead={lead}").json()
        assert row["rainfall_through_month"] == month
        months = [r for r in row["weather_months"] if r["month"] <= month]
        ratio = sum(r["prcp"] for r in months) / sum(r["prcp_normal"] for r in months)
        assert row["season_rain_anomaly_pct"] == round(100 * (ratio - 1), 1)


def test_all_district_lead_combinations_report_coverage_consistently(client):
    leads = client.get("/api/meta").json()["leads"]
    for district in client.get("/api/districts").json():
        slug = district["slug"]
        for lead in leads:
            rows = client.get(f"/api/backtest/{slug}?lead={lead}").json()["rows"]
            errors = client.get(f"/api/districts/{slug}/error-analysis?lead={lead}").json()["worst_misses"]
            for error in errors:
                match = next(row for row in rows if row["year"] == error["year"])
                expected = None
                if match["lo80"] is not None and match["hi80"] is not None:
                    expected = match["lo80"] <= match["actual"] <= match["hi80"]
                assert error["within_80_percent"] is expected

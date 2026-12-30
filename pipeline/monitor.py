"""Append-only forecast snapshots, rain drift checks and out-of-time scoring.

Run with python -m pipeline.monitor [--freeze] [--track] after a refresh.
"""

import argparse
import json
from pathlib import Path

import pandas as pd

from . import config

FIELDS = ["district_slug", "year", "lead", "forecast_t_ha", "trend_t_ha", "lo80", "hi80", "lo90", "hi90"]
DISTRICTS = {d.slug for d in config.DISTRICTS}


def freeze(payload: dict, directory: Path) -> None:
    if not payload["forecasts"]:
        return
    frame = pd.DataFrame(payload["forecasts"])[FIELDS]
    frame.insert(0, "generated_at", payload["generated_at"])
    directory.mkdir(exist_ok=True, parents=True)
    path = directory / (payload["generated_at"].replace(":", "") + ".csv")
    content = frame.to_csv(index=False, lineterminator="\n")
    if path.exists() and path.read_text(encoding="utf-8") == content:
        return
    with path.open("x", encoding="utf-8", newline="") as f:
        f.write(content)


def score_frozen(batch: pd.DataFrame, target: pd.DataFrame) -> list[str]:
    """Keep batches separate and require all 30 districts before reporting a score."""
    rows = []
    for (year, lead), g in batch.groupby(["year", "lead"]):
        actual = target[target.year == year][["district_slug", "yield_t_ha"]].dropna()
        matched = g.merge(actual, on="district_slug", validate="one_to_one")
        if set(matched.district_slug) != DISTRICTS:
            continue
        y = matched.yield_t_ha
        mse = ((matched.forecast_t_ha - y) ** 2).mean()
        baseline = ((matched.trend_t_ha - y) ** 2).mean()
        coverage = y.between(matched.lo80, matched.hi80).mean()
        skill = f"{1 - mse / baseline:+.1%}" if baseline > 0 else "N/A"
        rows.append(f"| {g.generated_at.iloc[0]} | {year} | {lead} | {mse**0.5:.3f} | {skill} | {coverage:.0%} |")
    return rows


def rain_drift(weather: pd.DataFrame, year: int, through: int) -> list[str]:
    """Compare like-for-like June-to-cutoff totals with the preceding ten years."""
    sub = weather[weather.year.between(year - 10, year) & weather.month.between(6, through)]
    matrix = sub.pivot(index=["year", "district_slug"], columns="month", values="prcp")
    totals = matrix.sum(axis=1, min_count=through - 5).unstack(level=0).reindex(columns=range(year - 10, year + 1))
    if set(totals.index) != DISTRICTS or totals.isna().any().any():
        raise ValueError("Missing district-month rainfall in monitoring window")
    hist = totals.iloc[:, :-1]
    flags = (totals[year] - hist.mean(axis=1)).abs() > 2 * hist.std(axis=1)
    return list(totals.index[flags])


def track(ev: dict, report: Path) -> str:
    """Optional local SQLite experiment store, outside the serving image."""
    import mlflow

    mlflow.set_tracking_uri("sqlite:///" + (config.ROOT / "mlflow.db").as_posix())
    mlflow.set_experiment("DhanDrishti")
    with mlflow.start_run(run_name=ev["generated_at"]) as run:
        chosen = ev["chosen"]
        mlflow.log_params(
            {
                "selection_window": chosen["window_seasons"],
                "weather_through": ev["data"]["weather_through"],
                "official_through": ev["data"]["last_season_with_official_yield"],
                **chosen["current_choice"],
            }
        )
        for lead in config.LEAD_MONTHS:
            for region, table in (("district", "test_by_lead"), ("state", "state_test_by_lead")):
                mlflow.log_metrics(
                    {f"{region}_{lead}_{k}": chosen[table][lead][k] for k in ("rmse", "mape", "skill_vs_trend")}
                )
            mlflow.log_metric(f"coverage80_{lead}", chosen["coverage"][lead]["80"]["coverage"])
        mlflow.log_artifact(str(config.PROCESSED / "evaluation.json"))
        mlflow.log_artifact(str(report))
        return run.info.run_id


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--freeze", action="store_true")
    parser.add_argument("--track", action="store_true")
    args = parser.parse_args()
    data = config.PROCESSED
    archive = config.DATA / "frozen"
    f = json.loads((data / "forecasts.json").read_text(encoding="utf-8"))
    ev = json.loads((data / "evaluation.json").read_text(encoding="utf-8"))
    if f["generated_at"] != ev["generated_at"]:
        raise ValueError("Forecast and evaluation timestamps differ")
    weather = pd.read_csv(data / "weather_monthly.csv")
    target = pd.read_csv(data / "kharif_rice.csv")
    lines = [
        "# Forecast monitoring",
        "",
        f"Generated from the {f['generated_at']} export.",
        "",
        "## Rainfall drift",
        "",
        "Districts with June-to-cutoff rainfall more than two sample standard deviations from their own "
        "previous ten seasons. These are review flags. Extreme weather may be real.",
        "",
    ]
    current = pd.DataFrame(f["forecasts"])
    if current.empty:
        lines.append("No open seasons.")
    else:
        for (year, lead), g in current.groupby(["year", "lead"]):
            if len(g) != len(DISTRICTS) or set(g.district_slug) != DISTRICTS:
                raise ValueError(f"Incomplete forecast for {year} {lead}")
            flagged = rain_drift(weather, int(year), config.LEAD_MONTHS[lead])
            lines.append(f"- {year} {lead} · {len(flagged)}/30 · {', '.join(flagged) or 'none'}")
    if args.freeze:
        freeze(f, archive)
    scores = []
    for path in sorted(archive.glob("*.csv")):
        scores.extend(score_frozen(pd.read_csv(path), target))
    lines.extend(
        [
            "",
            "## Frozen forecasts",
            "",
            "Each batch is scored separately once all 30 official district yields are present. Generation dates "
            "can be later than weather cutoffs. A retrospective batch does not establish prospective accuracy.",
            "",
        ]
    )
    if scores:
        lines.extend(
            [
                "| Generated (UTC) | Year | Lead | RMSE (t/ha) | Skill vs trend | 80% coverage |",
                "|---|---|---|---|---|---|",
                *scores,
            ]
        )
    else:
        lines.append(f"Awaiting matching yields. The official series ends in {target.year.max()}.")
    report = config.ROOT / "docs" / "MONITORING.md"
    report.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(report.read_text(encoding="utf-8"))
    if args.track:
        print("Local MLflow run", track(ev, report))


if __name__ == "__main__":
    main()

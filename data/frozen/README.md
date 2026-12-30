# Forecast archive

The 5 December 2026 export preserves all 300 district forecasts from the
[published snapshot](https://github.com/YashPandit09/DhanDrishti/blob/d9d2b37/data/processed/forecasts.json),
including its original interval bounds. These precede the weather-normal correction.
The year and lead describe the weather cutoff. The generation timestamp records
when the predictions were computed. Retrospective reconstructions are not
prospective field trials. Never replace an earlier batch with revised predictions.

The timestamped 30 December export uses trailing weather normals. Both it and the
earlier batch were computed after November. Use `python -m pipeline.monitor --freeze`
to append a snapshot without overwriting any previous run. Monthly refresh PRs
include the resulting [monitoring report](../../docs/MONITORING.md).

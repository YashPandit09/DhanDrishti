# DhanDrishti

**How early can weather improve a rice yield forecast in Odisha?** DhanDrishti estimates Kharif rice yield for
all 30 districts at five month-end cutoffs, July through November. Explore the map in English or Odia, pick a
district and compare the forecast with official yields, rainfall and past errors.

[![Open live dashboard](https://img.shields.io/badge/Open_live_dashboard-183D34?style=for-the-badge)](https://dhandrishti-app.onrender.com/)
[![CI](https://github.com/YashPandit09/DhanDrishti/actions/workflows/ci.yml/badge.svg)](https://github.com/YashPandit09/DhanDrishti/actions/workflows/ci.yml)
[![CodeQL](https://github.com/YashPandit09/DhanDrishti/actions/workflows/codeql.yml/badge.svg)](https://github.com/YashPandit09/DhanDrishti/actions/workflows/codeql.yml)
[![License](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

[Explore Cuttack](https://dhandrishti-app.onrender.com/district/cuttack) · [Model card](docs/MODEL_CARD.md) · [Forecast monitoring](docs/MONITORING.md) · [API docs](https://dhandrishti-app.onrender.com/api/docs)

The hosted service may take a moment to wake up. This walkthrough uses the committed data and production build.

![Walkthrough of the Odisha map, Cuttack yield and model evaluation](docs/demo.gif)

| District map | Cuttack forecast | Evaluation |
|---|---|---|
| [![Odisha yield map](docs/map.png)](docs/map.png) | [![Cuttack forecast with weather contributions](docs/district.png)](docs/district.png) | [![Evaluation against trend](docs/evaluation.png)](docs/evaluation.png) |

## What the backtest found

Across **1,500 district forecasts** from 2015–2024, the weather-aware system improved on the district trend
in October and November. Earlier predictions increased squared error. Pooling all five months, district MSE
was **1.5% higher** than trend. The current selection uses trend through September and an ensemble afterwards.

| Cutoff | District MAPE | District MSE reduction | State MSE reduction | Coverage of 80% range |
|---|---:|---:|---:|---:|
| July | 30.7% | −8.5% | −9.8% | 89% |
| August | 29.9% | −6.2% | −13.2% | 91% |
| September | 29.9% | −4.5% | −16.5% | 90% |
| October | 27.1% | +6.6% | +12.1% | 90% |
| November | 27.5% | +5.0% | +11.5% | 88% |

MSE reduction compares mean squared error with the trend-only baseline. State forecasts weight districts by the
latest known rice area. Coverage measures how often official yields fell inside an interval. Even wide intervals
can cover most observations.

**Evaluation limits.** Each historical fit uses earlier yield seasons. Weather anomalies use complete months
from up to 30 previous years. The selection rule changed after inspection of the first test results, and the
weather and cyclone archives can be revised. Treat these numbers as a retrospective comparison. The
[forecast archive](data/frozen/) records when each batch was actually computed. Official yields in the source
currently stop at 2024.

## Engineering highlights

- **Inputs** combine 27 seasons of DES and UPAg rice statistics, NASA POWER daily weather, NOAA IBTrACS storm
  tracks and geoBoundaries. The pipeline reconciles district aliases, checks rainfall units and flags unusual
  yields. The crop explorer covers 21,755 source rows across 40 crops.
- **Models** use a Huber trend per district. A rolling eight-season comparison chooses trend, Ridge, LightGBM
  or their average separately for each cutoff. Prediction ranges use earlier relative errors. Driver charts
  combine linear contributions and TreeSHAP for weather-aware estimates.
- **Dashboard** pairs a keyboard-accessible SVG map with searchable district lists, charts, table views,
  English and Odia text, and light and dark themes. Live weather uses Open-Meteo, then MET Norway if the
  primary service fails. If both fail, a recent cached forecast is labelled with its original timestamp.
  Mandi prices are optional.
- **Additional context** includes quality-filtered MODIS NDVI/EVI samples, irrigated paddy area and an Odisha
  reservoir snapshot. These short records are displayed separately from the model.
  [Sources and limitations](data/README.md)
- **Deployment** uses a non-root container, FastAPI and React with TypeScript. GitHub Actions runs Python,
  frontend, Playwright and Docker tests. See [security notes](SECURITY.md) for the outstanding offline
  training dependency advisory.

## Quick start

### Docker (recommended)

```bash
git clone https://github.com/YashPandit09/DhanDrishti.git
cd DhanDrishti
docker compose up --build
```

Open <http://localhost:8000>. API docs: <http://localhost:8000/api/docs>.

The publish workflow targets `ghcr.io/yashpandit09/dhandrishti` on pushes to main and version tags.

### Without Docker (Python 3.12 + Node 22)

```bash
python -m venv .venv && source .venv/bin/activate     # Windows: .venv\Scripts\activate
pip install -r backend/requirements.txt
cd frontend && npm ci && npm run build && cd ..
uvicorn backend.app.main:create_app --factory --port 8000 --no-proxy-headers
```

For frontend development, run the API as above and `cd frontend && npm run dev` (http://localhost:5173, proxies
`/api` to port 8000).

## Deploy

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/YashPandit09/DhanDrishti)

The image runs on any container host (Render, Fly.io, Railway, Google Cloud Run, a VPS) and listens on `$PORT`
(default 8000). The app needs no database and no secrets. Optional settings:

| Variable | Purpose | Default |
|---|---|---|
| `DATA_GOV_IN_API_KEY` | Enables live mandi prices (free key from data.gov.in) | unset (feature off) |
| `CORS_ORIGINS` | Extra origins allowed to call the API | empty (same-origin) |
| `LIVE_RATE_LIMIT_PER_MINUTE` | Per-IP limit for the live endpoints | `60` |
| `WEATHER_CACHE_PATH` | Writable SQLite file for recent weather | system temp directory under `dhandrishti/` |
| `WEATHER_CACHE_SECONDS` | Fresh lifetime in seconds | `1800` |
| `WEATHER_STALE_SECONDS` | Extra fallback time after expiry, set to zero to disable | `21600` |

## Run the tests

With the virtual environment active, run these commands from the project root.

```bash
python -m pip install -r backend/requirements-dev.txt -r pipeline/requirements.txt
ruff check .
ruff format --check pipeline backend
python -m pytest -q
cd frontend
npm ci
npm run lint
npm test
npm run build
npx playwright install chromium --only-shell
npm run test:e2e
```

Playwright starts FastAPI on loopback port 8127 and exercises the built app. Set `E2E_PYTHON` to a specific
interpreter or `E2E_BASE_URL` to an already running local instance. To regenerate the screenshots and GIF
from the frontend directory, run `CAPTURE_DEMO=1 npm run test:e2e -- preview` in Bash or
`$env:CAPTURE_DEMO="1"; npm run test:e2e -- preview` in PowerShell.

## Reproduce the science

```bash
pip install -r pipeline/requirements.txt
python -m pipeline all          # download public data, rebuild features, backtest every model, forecast
python -m pipeline all --refresh-weather   # later in the season: fetch the newest weather and update forecasts
```

Run `python -m pipeline run` to reuse existing raw downloads. The main pipeline writes `data/processed/` and
[the model card](docs/MODEL_CARD.md). The scheduled workflow also runs `python -m pipeline.monitor --freeze`
on the fifth of July through December. Each refresh proposes a pull request with new forecasts, an append-only
snapshot and a report on rainfall drift and any newly scoreable batches. Refreshes do not run on the serving host.

### Optional experiment tracking

```bash
python -m pip install -r pipeline/requirements-tracking.txt
python -m pipeline.monitor --track
```

This logs per-month scores, coverage, model choices, the full evaluation and the monitoring report to a local
MLflow SQLite database (`mlflow.db`) and artifact directory (`mlruns/`). Both are ignored by Git. The satellite
snapshot has its own reproducible [download step](data/README.md#supplementary-observations).

## How it works

```mermaid
flowchart LR
  subgraph Public data
    A[DES + UPAg crop statistics]
    B[NASA POWER daily weather]
    C[NOAA IBTrACS cyclones]
    D[geoBoundaries districts]
  end
  A & B & C & D --> P[pipeline/<br/>harmonise, features,<br/>rolling backtests,<br/>conformal intervals]
  P --> F[(data/processed<br/>CSV + JSON)]
  F --> API[FastAPI<br/>read-only API]
  OM[Open-Meteo or MET Norway] -. cached proxy .-> API
  AG[data.gov.in mandi prices] -. optional cached proxy .-> API
  API --> UI[React app<br/>map, charts, tables]
```

```
pipeline/   data download, harmonisation, features, models, evaluation, model-card report (+ tests)
backend/    FastAPI app: read-only data API, live weather/price proxies, security middleware (+ tests)
frontend/   React + TypeScript (Vite); hand-built accessible SVG charts and a d3-geo district map
data/       processed, versioned artefacts the app serves (raw downloads are git-ignored)
docs/       generated model card
```

## API

Interactive documentation is served at `/api/docs`. Main endpoints:

| Endpoint | Returns |
|---|---|
| `GET /api/meta` | Data freshness, available seasons and issue dates, enabled features |
| `GET /api/forecasts?year=2026&lead=Sep` | All districts for one season and issue date, plus the state figure |
| `GET /api/forecasts/{district}` | Every current forecast for a district, with drivers and nearby cyclones |
| `GET /api/backtest/{district}?lead=Oct` | Past out-of-sample forecasts vs official yields |
| `GET /api/districts/{district}/yields?crop=Rice&season=Winter` | Official statistics for any crop |
| `GET /api/model-card` | Evaluation results and protocol |
| `GET /api/live/weather/{district}` | Seven days of weather with provider, fetch time and stale flag when applicable |

Open-Meteo supplies local calendar days. The [MET Norway fallback](https://api.met.no/weatherapi/locationforecast/2.0/documentation)
combines four six-hour periods from 05:30 IST for each complete day. It leaves rain probability and maximum wind
unavailable and caches results for at least three hours on the instance. The weather panel is separate from the
seasonal rice yield model.

## Security

No accounts and no personal data. The only optional secret stays on the server. Outbound calls go only to fixed
hosts with allow-listed parameters, and the app sets a strict CSP. The container runs as non-root, and CI scans for
secrets and vulnerable dependencies. Details and how to report a vulnerability: [SECURITY.md](SECURITY.md).

## Credits and licence

Built on the work of our Smart India Hackathon 2025 team (problem statement SIH25044, Government of Odisha). Full
acknowledgements and data citations are in [CREDITS.md](CREDITS.md).

Code: [MIT](LICENSE). Data files keep their source licences ([data/README.md](data/README.md)). Forecasts are
statistical estimates, not official statistics or agronomic advice.

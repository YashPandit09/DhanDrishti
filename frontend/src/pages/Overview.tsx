import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { api } from "../api";
import { DIVERGING, SEQUENTIAL } from "../colors";
import { ChoroplethMap, ScaleLegend, type MapDatum } from "../components/ChoroplethMap";
import { Figure } from "../components/Figure";
import { ErrorNote, Loading } from "../components/State";
import { dateLabel, signedPct, tHa } from "../format";
import { useAsync } from "../hooks";
import { districtName, matches, month, tr } from "../i18n";
import type { Lead } from "../types";

type SortKey = "name" | "forecast" | "anomaly" | "rain";

export default function Overview() {
  const meta = useAsync(api.meta, []);
  const geo = useAsync(api.geojson, []);
  const districts = useAsync(api.districts, []);
  const card = useAsync(api.modelCard, []);
  const [params, setParams] = useSearchParams();
  const years = Object.keys(meta.data?.forecast_years ?? {})
    .map(Number)
    .sort((a, b) => b - a);
  const year = years.find((y) => y === Number(params.get("season"))) ?? years[0];
  const available = meta.data?.forecast_years[String(year)] ?? [];
  const lead = available.find((l) => l === params.get("lead")) ?? available.at(-1);
  const change = (season: number, l?: Lead) =>
    setParams({ season: String(season), ...(l ? { lead: l } : {}) }, { replace: true });
  const map = useAsync(
    (s) => (year && lead ? api.forecastMap(year, lead, s) : Promise.resolve(undefined)),
    [year, lead],
  );
  const [relative, setRelative] = useState(false);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<{ key: SortKey; desc: boolean }>({ key: "forecast", desc: true });
  const search = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "/" && !e.metaKey && !e.ctrlKey && !e.altKey && e.target !== search.current) {
        e.preventDefault();
        search.current?.focus();
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  const error = meta.error ?? geo.error ?? districts.error ?? map.error;
  if (error) return <ErrorNote error={error} />;
  if (meta.data && !year) return <p>{tr("No upcoming forecasts yet.", "ଏପର୍ଯ୍ୟନ୍ତ ନୂଆ ପୂର୍ବାନୁମାନ ନାହିଁ।")}</p>;
  if (!lead || !meta.data || !districts.data || !geo.data || !map.data) return <Loading />;
  const state = map.data.state;
  const scale = relative ? DIVERGING : SEQUENTIAL;
  const bySlug = new Map(districts.data.map((d) => [d.slug, d]));
  const queryString = "season=" + year + "&lead=" + lead;
  const districtsMap: Record<string, MapDatum> = {};
  const rows = map.data.districts.map((f) => {
    const d = bySlug.get(f.district_slug)!;
    const name = districtName(d);
    const forecast = f.forecast_t_ha,
      anomaly = f.anomaly_pct,
      rain = f.season_rain_anomaly_pct;
    const range = f.lo80.toFixed(2) + "–" + f.hi80.toFixed(2);
    districtsMap[d.slug] = {
      name,
      slug: d.slug,
      value: relative ? anomaly : forecast,
      lines: [
        { label: tr("Forecast", "ଅନୁମାନ"), value: tHa(forecast) },
        { label: tr("80% range", "80% ସୀମା"), value: range },
        { label: tr("vs trend", "ଧାରାଠାରୁ"), value: signedPct(anomaly, 1) },
      ],
    };
    return { d, name, forecast, anomaly, rain, range };
  });
  const filtered = rows
    .filter((r) => matches(r.d, query))
    .sort((a, b) => {
      const k = sort.key;
      return (sort.desc ? -1 : 1) * (k === "name" ? a.name.localeCompare(b.name) : a[k] - b[k]);
    });
  const th = (key: SortKey, label: string) => (
    <th
      className={key === "name" ? undefined : "num"}
      aria-sort={sort.key === key ? (sort.desc ? "descending" : "ascending") : "none"}
    >
      <button onClick={() => setSort({ key, desc: sort.key === key ? !sort.desc : key !== "name" })}>
        {label} {sort.key === key ? (sort.desc ? "↓" : "↑") : ""}
      </button>
    </th>
  );
  const table = (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            {th("name", tr("District", "ଜିଲ୍ଲା"))}
            {th("forecast", "t/ha")}
            <th className="num">{tr("80% range", "80% ସୀମା")}</th>
            {th("anomaly", tr("vs trend", "ଧାରାଠାରୁ"))}
            {th("rain", tr("Rain vs normal", "ବର୍ଷାର ତଫାତ"))}
          </tr>
        </thead>
        <tbody>
          {filtered.map((r) => (
            <tr key={r.d.slug}>
              <td>
                <Link to={"/district/" + r.d.slug + "?" + queryString}>{r.name}</Link>
              </td>
              <td className="num">{r.forecast.toFixed(2)}</td>
              <td className="num">{r.range}</td>
              <td className="num">{signedPct(r.anomaly, 1)}</td>
              <td className="num">{signedPct(r.rain)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
  const ev = card.data?.chosen;
  const above = rows.filter((r) => r.anomaly > 3).length;
  const below = rows.filter((r) => r.anomaly < -3).length;
  return (
    <>
      <section className="opening">
        <div>
          <div className="eyebrow">
            {tr("Kharif season", "ଖରିଫ ଋତୁ")} · {year}
          </div>
          <h1>{tr("Odisha rice outlook", "ଓଡ଼ିଶାର ଚାଉଳ ଅମଳ ପୂର୍ବାନୁମାନ")}</h1>
          <p>
            {tr(
              "Explore milled rice yield forecasts across all 30 districts.",
              "ସମସ୍ତ 30ଟି ଜିଲ୍ଲାର ଚାଉଳ ଅମଳର ଅନୁମାନ ଦେଖନ୍ତୁ।",
            )}
          </p>
        </div>
        <div className="filters">
          <label className="field">
            {tr("Season", "ଋତୁ")}
            <select value={year} onChange={(e) => change(Number(e.target.value))}>
              {years.map((y) => (
                <option key={y}>{y}</option>
              ))}
            </select>
          </label>
          <div className="field">
            {tr("Forecast at month end", "ମାସ ଶେଷରେ ଅନୁମାନ")}
            <div className="seg">
              {meta.data.leads.map((l) => (
                <button
                  key={l}
                  disabled={!available.includes(l)}
                  aria-pressed={lead === l}
                  onClick={() => change(year, l)}
                >
                  {month(l)}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>
      {state && (
        <section className="summary">
          <div>
            <span>{tr("Statewide yield", "ରାଜ୍ୟର ଅମଳ")}</span>
            <strong>
              {state.forecast_t_ha.toFixed(2)} <small>t/ha</small>
            </strong>
            <small>{tr("Weighted by rice area", "ଧାନ ଚାଷ କ୍ଷେତ୍ରଫଳ ଅନୁସାରେ")}</small>
          </div>
          <div>
            <span>{tr("80% prediction range", "80% ଅନୁମାନ ସୀମା")}</span>
            <strong>
              {state.lo80.toFixed(2)}–{state.hi80.toFixed(2)}
            </strong>
            <small>{tr("Tonnes per hectare", "ଟନ୍ ପ୍ରତି ହେକ୍ଟର")}</small>
          </div>
          <div>
            <span>{tr("Against trend", "ଧାରା ସହ ତୁଳନା")}</span>
            <strong>{signedPct((state.forecast_t_ha / state.trend_t_ha - 1) * 100, 1)}</strong>
            <small>
              {tr("Trend estimate", "ଧାରା ଅନୁମାନ")} {tHa(state.trend_t_ha)}
            </small>
          </div>
          <div>
            <span>{tr("Forecast model", "ଅନୁମାନ ପଦ୍ଧତି")}</span>
            <strong>
              {{ trend: tr("Trend", "ଧାରା"), ridge: "Ridge", lgbm: "LightGBM", ensemble: tr("Ensemble", "ମିଶ୍ରଣ") }[
                meta.data.model_by_lead[lead]?.split("|")[0]
              ] ?? "–"}
            </strong>
            <small>
              {tr("Weather through", "ପାଣିପାଗ ତଥ୍ୟ")} {dateLabel(map.data.districts[0].issued_after)}
            </small>
          </div>
        </section>
      )}
      <div className="atlas">
        <Figure
          title={tr("District map", "ଜିଲ୍ଲା ମାନଚିତ୍ର")}
          table={table}
          busy={map.loading}
          actions={
            <div className="seg">
              <button aria-pressed={!relative} onClick={() => setRelative(false)}>
                {tr("Yield", "ଅମଳ")}
              </button>
              <button aria-pressed={relative} onClick={() => setRelative(true)}>
                {tr("vs trend", "ଧାରାଠାରୁ")}
              </button>
            </div>
          }
        >
          <div className="map-paper">
            <div className="compass" aria-hidden="true">
              N
              <svg viewBox="0 0 18 28">
                <path fill="currentColor" d="M9 0L17 26 9 20 1 26Z" />
                <path fill="var(--surface)" d="M9 4L14 22 9 18Z" />
              </svg>
            </div>
            <ChoroplethMap
              geojson={geo.data}
              data={districtsMap}
              scale={scale}
              ariaLabel={tr("District forecasts", "ଜିଲ୍ଲା ପୂର୍ବାନୁମାନ")}
              linkQuery={queryString}
            />
            <em>{tr("Bay of Bengal", "ବଙ୍ଗୋପସାଗର")}</em>
          </div>
          <ScaleLegend
            scale={scale}
            title={
              relative
                ? tr("Compared with trend (±3% neutral)", "ଧାରା ସହ ତୁଳନା (±3%)")
                : tr("Forecast yield · t/ha", "ଅନୁମାନିତ ଅମଳ · t/ha")
            }
          />
        </Figure>
        <section className="card directory">
          <div className="card-head">
            <h2>{tr("Districts", "ଜିଲ୍ଲା")}</h2>
            <select
              aria-label={tr("Order districts", "ଜିଲ୍ଲା କ୍ରମ")}
              value={sort.key + (sort.desc ? "-desc" : "-asc")}
              onChange={(e) => {
                const [key, dir] = e.target.value.split("-");
                setSort({ key: key as SortKey, desc: dir === "desc" });
              }}
            >
              {[
                ["forecast", tr("Yield", "ଅମଳ")],
                ["name", tr("Name", "ନାମ")],
                ["anomaly", tr("vs trend", "ଧାରାଠାରୁ")],
                ["rain", tr("Rain", "ବର୍ଷା")],
              ].map(([k, v]) =>
                ["desc", "asc"].map((dir) => (
                  <option key={k + dir} value={k + "-" + dir}>
                    {v} {dir === "desc" ? "↓" : "↑"}
                  </option>
                )),
              )}
            </select>
          </div>
          <div className="search">
            <svg viewBox="0 0 20 20" width="18" aria-hidden="true" stroke="currentColor" fill="none" strokeWidth="1.6">
              <circle cx="8" cy="8" r="6" />
              <path d="m13 13 5 5" />
            </svg>
            <input
              type="search"
              ref={search}
              placeholder={tr("Find a district", "ଜିଲ୍ଲା ଖୋଜନ୍ତୁ")}
              aria-label={tr("Find a district", "ଜିଲ୍ଲା ଖୋଜନ୍ତୁ")}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {!query && <kbd>/</kbd>}
          </div>
          <div className="index-head">
            <span>
              {filtered.length} {tr("districts", "ଜିଲ୍ଲା")}
            </span>
            <span>{tr("Yield", "ଅମଳ")} · t/ha</span>
          </div>
          <div className="index-list" key={queryString + query + sort.key + sort.desc}>
            {filtered.map((r) => (
              <Link key={r.d.slug} to={"/district/" + r.d.slug + "?" + queryString}>
                <span>{r.name}</span>
                <i aria-hidden="true">
                  <b style={{ width: Math.min(100, (r.forecast / 4) * 100) + "%" }} />
                </i>
                <strong>{r.forecast.toFixed(2)}</strong>
                <span aria-hidden="true">↗</span>
              </Link>
            ))}
            {!filtered.length && <p role="status">{tr("No matching district.", "କୌଣସି ଜିଲ୍ଲା ମିଳିଲା ନାହିଁ।")}</p>}
          </div>
        </section>
      </div>
      <section className="notes grid-2">
        <div>
          <h2>{tr("Reading the map", "ମାନଚିତ୍ର ବୁଝନ୍ତୁ")}</h2>
          <p>
            {tr(
              "Select any district to explore rainfall, forecast drivers and past errors. The long-term trend comes from its previous yields.",
              "ବର୍ଷା, ପୂର୍ବାନୁମାନର କାରଣ ଓ ପୁରୁଣା ତ୍ରୁଟି ଦେଖିବାକୁ ଜିଲ୍ଲା ବାଛନ୍ତୁ। ପୂର୍ବ ଅମଳରୁ ଧାରା ନିର୍ଣ୍ଣୟ ହୁଏ।",
            )}
          </p>
          <strong>
            {above} {tr("above trend", "ଧାରାଠାରୁ ଅଧିକ")} · {rows.length - above - below}{" "}
            {tr("within ±3%", "±3% ମଧ୍ୟରେ")} · {below} {tr("below trend", "ଧାରାଠାରୁ କମ୍")}
          </strong>
        </div>
        <div>
          <h2>{tr("Historical performance", "ପୂର୍ବ ଫଳାଫଳ")}</h2>
          {ev && (
            <p>
              {tr("Mean absolute percentage error, 2015–24", "ହାରାହାରି ଶତକଡ଼ା ତ୍ରୁଟି, 2015–24")} · {month(lead)}
              <br />
              {tr("District", "ଜିଲ୍ଲା")} {ev.test_by_lead[lead].mape.toFixed(1)}% · {tr("State", "ରାଜ୍ୟ")}{" "}
              {ev.state_test_by_lead[lead].mape.toFixed(1)}% · {tr("80% range coverage", "80% ସୀମାରେ")}{" "}
              {Math.round(ev.coverage[lead]["80"].coverage * 100)}%
            </p>
          )}
          <Link to="/methodology">{tr("Explore the backtests", "ପରୀକ୍ଷା ଫଳ ଦେଖନ୍ତୁ")} →</Link>
        </div>
      </section>
    </>
  );
}

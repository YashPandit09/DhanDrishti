import { Link, useParams, useSearchParams } from "react-router";
import { api } from "../api";
import { FieldContext } from "../components/FieldContext";
import { CropExplorer } from "../components/CropExplorer";
import { DriverBars } from "../components/DriverBars";
import { Figure, LegendLine, LegendRect } from "../components/Figure";
import { LineChart } from "../components/LineChart";
import { LiveWeather } from "../components/LiveWeather";
import { MarketPrices } from "../components/MarketPrices";
import { RainColumns } from "../components/RainColumns";
import { ErrorNote, Loading, WarningIcon } from "../components/State";
import { dateLabel, driverValue, leadName, monthName, paddyQuintalPerAcre, signed, signedPct, tHa } from "../format";
import { useAsync } from "../hooks";
import { districtName, driverLabel, month, tr } from "../i18n";
import type { Lead } from "../types";

export default function DistrictPage() {
  const { slug = "" } = useParams();
  const meta = useAsync((s) => api.meta(s), []);
  const detail = useAsync((s) => api.district(slug, s), [slug]);
  const fcs = useAsync((s) => api.districtForecasts(slug, s), [slug]);

  const years = Object.keys(meta.data?.forecast_years ?? {})
    .map(Number)
    .sort((a, b) => b - a);
  const [params, setParams] = useSearchParams();
  const yearParam = Number(params.get("season"));
  const yearSel = years.includes(yearParam) ? yearParam : null;
  const leadSel = params.get("lead") as Lead | null;
  const setYear = (y: number) =>
    setParams(
      (p) => {
        p.set("season", String(y));
        return p;
      },
      { replace: true },
    );
  const setLead = (l: Lead) =>
    setParams(
      (p) => {
        p.set("lead", l);
        return p;
      },
      { replace: true },
    );
  const year = yearSel ?? years[0];
  const available = meta.data?.forecast_years[String(year)] ?? [];
  const lead = leadSel && available.includes(leadSel) ? leadSel : available[available.length - 1];

  const bt = useAsync((s) => (lead ? api.backtest(slug, lead, s) : Promise.resolve(undefined)), [slug, lead]);
  const season = useAsync((s) => (year ? api.seasonWeather(slug, year, s) : Promise.resolve(undefined)), [slug, year]);
  const worstMisses = useAsync(
    (s) => (lead ? api.districtErrorAnalysis(slug, lead, 5, s) : Promise.resolve(undefined)),
    [slug, lead],
  );

  const error = detail.error ?? meta.error ?? fcs.error;
  if (error) return <ErrorNote error={error} />;
  if (!detail.data || !meta.data || !fcs.data) return <Loading />;
  if (!year || !lead) return <p>{tr("No forecast available.", "ଅନୁମାନ ଉପଲବ୍ଧ ନାହିଁ।")}</p>;
  const official = tr("Official", "ସରକାରୀ");
  const predicted = tr("Forecast", "ଅନୁମାନ");
  const range = tr("80% range", "80% ସୀମା");
  const miss = tr("Error", "ତ୍ରୁଟି");
  const kharif = tr("Kharif", "ଖରିଫ");
  const modelNames: Record<string, string> = {
    trend: tr("Trend only", "କେବଳ ଧାରା"),
    ensemble: tr("Weather ensemble", "ପାଣିପାଗ ଆଧାରିତ ମିଶ୍ରଣ"),
    ridge: "Ridge",
    lgbm: "LightGBM",
  };

  const d = detail.data;
  const forecast = fcs.data?.forecasts.find((f) => f.year === year && f.lead === lead);
  const storms = (forecast?.cyclones ?? []).filter((c) => c.max_wind_kt >= 34);
  const seasonal = (forecast?.drivers ?? []).filter((dr) => dr.unit !== "flag");
  const futureForLead = (fcs.data?.forecasts ?? []).filter((f) => f.lead === lead).sort((a, b) => a.year - b.year);
  const lastOfficial = [...d.kharif_rice].reverse().find((r) => r.yield_t_ha != null);
  const rows = bt.data?.rows ?? [];
  const cutoff = forecast ? Number(forecast.issued_after.slice(5, 7)) : 0;
  const months = season.data?.months.filter((m) => m.month <= cutoff) ?? [];

  const pastMisses = rows.filter(
    (r) => r.actual != null && r.forecast != null && r.year >= 2015 && r.year <= 2024 && r.actual > 0,
  );
  const mape = pastMisses.length
    ? (pastMisses.reduce((acc, r) => acc + Math.abs(r.forecast! / r.actual! - 1), 0) / pastMisses.length) * 100
    : null;
  const trendDelta = forecast ? (forecast.forecast_t_ha / forecast.trend_t_ha - 1) * 100 : null;

  const unavailable = tr("N/A", "ପ୍ରଯୁଜ୍ୟ ନୁହେଁ");
  const backtestTable = (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>{kharif}</th>
            <th className="num">{official} (t/ha)</th>
            <th className="num">{predicted} (t/ha)</th>
            <th className="num">{range}</th>
            <th className="num">{miss}</th>
          </tr>
        </thead>
        <tbody>
          {[...futureForLead].reverse().map((f) => (
            <tr key={f.year}>
              <td>{f.year}</td>
              <td className="num">{tr("Pending", "ଅପେକ୍ଷାରେ")}</td>
              <td className="num">{f.forecast_t_ha.toFixed(2)}</td>
              <td className="num">
                {f.lo80.toFixed(2)}–{f.hi80.toFixed(2)}
              </td>
              <td className="num">{unavailable}</td>
            </tr>
          ))}
          {[...rows].reverse().map((r) => (
            <tr key={r.year}>
              <td>
                {r.year}
                {r.qc_flag ? (
                  <span className="muted small">
                    {" "}
                    · {tr(r.qc_flag.replace("_", " "), r.qc_flag === "unusually_high" ? "ଅସାଧାରଣ ଅଧିକ" : "ଅସାଧାରଣ କମ୍")}
                  </span>
                ) : null}
              </td>
              <td className="num">{r.actual?.toFixed(2) ?? "–"}</td>
              <td className="num">{r.forecast?.toFixed(2) ?? "–"}</td>
              <td className="num">
                {r.lo80 != null && r.hi80 != null ? `${r.lo80.toFixed(2)}–${r.hi80.toFixed(2)}` : unavailable}
              </td>
              <td className="num">{r.actual && r.forecast ? signedPct((r.forecast / r.actual - 1) * 100) : "–"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  const rainTable = (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>{tr("Month", "ମାସ")}</th>
            <th className="num">{tr("Rainfall (mm)", "ବର୍ଷା (ମିମି)")}</th>
            <th className="num">{tr("Normal (mm)", "ସ୍ୱାଭାବିକ (ମିମି)")}</th>
            <th className="num">{tr("Of normal", "ସ୍ୱାଭାବିକର ଶତକଡ଼ା")}</th>
            <th className="num">{tr("Heavy-rain days", "ପ୍ରବଳ ବର୍ଷା ଦିନ")}</th>
          </tr>
        </thead>
        <tbody>
          {months.map((m) => (
            <tr key={m.month}>
              <td>{monthName(m.month)}</td>
              <td className="num">{m.prcp == null ? "–" : Math.round(m.prcp)}</td>
              <td className="num">{m.prcp_normal == null ? "–" : Math.round(m.prcp_normal)}</td>
              <td className="num">
                {m.prcp != null && m.prcp_normal ? `${Math.round((m.prcp / m.prcp_normal) * 100)}%` : "–"}
              </td>
              <td className="num">{m.heavy_days ?? "–"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  const actualPts = rows.map((r) => ({ x: r.year, y: r.actual }));
  const forecastPts = [
    ...rows.map((r) => ({ x: r.year, y: r.forecast })),
    ...futureForLead.map((f) => ({ x: f.year, y: f.forecast_t_ha })),
  ];
  const bandPts = [
    ...rows.map((r) => ({ x: r.year, lo: r.lo80, hi: r.hi80 })),
    ...futureForLead.map((f) => ({ x: f.year, lo: f.lo80, hi: f.hi80 })),
  ];

  return (
    <>
      <div className="page-head">
        <Link className="back-crumb" to={`/?season=${year}&lead=${lead}`}>
          ← {tr("Back to Outlook", "ପୂର୍ବାନୁମାନକୁ ଫେରନ୍ତୁ")}
        </Link>
        <div className="opening">
          <div>
            <h1>{districtName(d)}</h1>
            <p>
              {tr("Latest official yield", "ସଦ୍ୟତମ ସରକାରୀ ଅମଳ")} ·{" "}
              {lastOfficial ? `${tHa(lastOfficial.yield_t_ha)} (${lastOfficial.year})` : "–"}
            </p>
            <div className="tag-row">
              {d.coastal && <span className="info-tag">{tr("Coastal district", "ଉପକୂଳ ଜିଲ୍ଲା")}</span>}
              {d.kbk && <span className="info-tag">{tr("Drought-prone KBK region", "ମରୁଡ଼ି ପ୍ରବଣ କେବିକେ ଅଞ୍ଚଳ")}</span>}
              {d.aliases.length > 0 && (
                <span className="info-tag">
                  {tr("Also written", "ଅନ୍ୟ ନାମ")} {d.aliases.join(", ")}
                </span>
              )}
            </div>
          </div>
          <div className="filters">
            <label className="field">
              {tr("Season", "ଋତୁ")}
              <select value={year} onChange={(e) => setYear(Number(e.target.value))}>
                {years.map((y) => (
                  <option key={y} value={y}>
                    {kharif} {y}
                  </option>
                ))}
              </select>
            </label>
            <div className="field">
              {tr("Forecast at month end", "ମାସ ଶେଷରେ ଅନୁମାନ")}
              <div className="seg">
                {meta.data.leads.map((l) => (
                  <button
                    key={l}
                    aria-pressed={lead === l}
                    disabled={!available.includes(l)}
                    onClick={() => setLead(l)}
                  >
                    {month(l)}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
      <div className="grid-2">
        <div className="card" aria-labelledby="fc-h">
          <h2 id="fc-h">
            {tr("Rice yield forecast", "ଚାଉଳ ଅମଳ ଅନୁମାନ")} · {month(lead)} {year}
          </h2>
          <div className="hero">
            <span className="hero-value">
              {forecast ? forecast.forecast_t_ha.toFixed(2) : "–"}
              <small>t/ha</small>
            </span>
            {forecast && (
              <>
                <span className="hero-meta">
                  {range} {forecast.lo80.toFixed(2)}–{forecast.hi80.toFixed(2)} · {tr("90% range", "90% ସୀମା")}{" "}
                  {forecast.lo90.toFixed(2)}–{forecast.hi90.toFixed(2)}
                </span>
              </>
            )}
          </div>
          {forecast && (
            <>
              <div className="tiles">
                <div className="tile">
                  <div className="tile-label">{tr("vs trend", "ଧାରାଠାରୁ")}</div>
                  <div className="tile-value">{signedPct(trendDelta ?? 0, 1)}</div>
                  <div className="tile-note">
                    {tr("Trend", "ଧାରା")} {forecast.trend_t_ha.toFixed(2)} t/ha
                  </div>
                </div>
                <div className="tile">
                  <div className="tile-label">
                    {tr("vs official", "ସରକାରୀ ଅମଳଠାରୁ")} {lastOfficial?.year}
                  </div>
                  <div className="tile-value">
                    {lastOfficial?.yield_t_ha
                      ? signedPct((forecast.forecast_t_ha / lastOfficial.yield_t_ha - 1) * 100, 0)
                      : "–"}
                  </div>
                  <div className="tile-note">{tHa(lastOfficial?.yield_t_ha)}</div>
                </div>
                <div className="tile">
                  <div className="tile-label">{tr("As paddy, roughly", "ଆନୁମାନିକ ଧାନ")}</div>
                  <div className="tile-value">{paddyQuintalPerAcre(forecast.forecast_t_ha).toFixed(1)}</div>
                  <div className="tile-note">{tr("quintal per acre", "କ୍ୱିଣ୍ଟାଲ ପ୍ରତି ଏକର")}</div>
                </div>
              </div>
              <p className="small muted" style={{ marginBottom: 0 }}>
                {modelNames[forecast.model.split("|")[0]]} · {tr("Rain vs normal", "ସ୍ୱାଭାବିକଠାରୁ ବର୍ଷାର ତଫାତ")}{" "}
                {signedPct(forecast.season_rain_anomaly_pct)}
                {mape != null && (
                  <>
                    <br />
                    {tr("Mean absolute percentage error", "ହାରାହାରି ନିରପେକ୍ଷ ଶତକଡ଼ା ତ୍ରୁଟି")} ({month(lead)} 2015–24) ·{" "}
                    {mape.toFixed(1)}%
                  </>
                )}
              </p>
              {storms.length > 0 && (
                <ul style={{ listStyle: "none", padding: 0, margin: "12px 0 0", display: "grid", gap: 6 }}>
                  {storms.map((c) => (
                    <li key={`${c.name}-${c.date}`}>
                      <span className="badge">
                        <WarningIcon />
                        <span>
                          <strong>
                            {c.name === "Unnamed depression" ? tr("Unnamed storm", "ନାମହୀନ ବାତ୍ୟା") : c.name}
                          </strong>{" "}
                          · {dateLabel(c.date)} · {c.closest_km} km · {c.max_wind_kt} {tr("knots", "ନଟ୍")}
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
          {!forecast && <p className="muted">{tr("No forecast for this selection.", "ଏହି ଚୟନ ପାଇଁ ଅନୁମାନ ନାହିଁ।")}</p>}
        </div>

        <div className="card" aria-labelledby="drv-h">
          <h2 id="drv-h">{tr("What moves this forecast", "ଅନୁମାନର କାରଣ")}</h2>
          {seasonal.length > 0 ? (
            <>
              <p className="sub">
                {tr(
                  "Estimated effects in t/ha. Green raises the forecast and rust lowers it.",
                  "ଧାରା ତୁଳନାରେ ପରିବର୍ତ୍ତନ (ଟନ୍ ପ୍ରତି ହେକ୍ଟର)। ସବୁଜ ବୃଦ୍ଧି ଓ ମାଟିଆ ହ୍ରାସ ସୂଚାଏ।",
                )}
              </p>
              <DriverBars
                format={(v) => signed(v, 2)}
                bars={seasonal.map((dr) => ({
                  key: dr.feature,
                  label: driverLabel(dr.feature, dr.label),
                  value: driverValue(dr.value, dr.unit),
                  effect: dr.effect_t_ha,
                }))}
              />
            </>
          ) : (
            <div className="notice">
              {forecast?.model.startsWith("trend")
                ? tr(
                    "The trend had the lowest recent error for this month. Weather does not adjust this estimate.",
                    "ଏହି ମାସରେ ଧାରା ପଦ୍ଧତିର ତ୍ରୁଟି ସବୁଠାରୁ କମ୍ ଥିଲା। ପାଣିପାଗ ଏହି ଅନୁମାନକୁ ବଦଳାଏ ନାହିଁ।",
                  )
                : tr("No individual weather effects to show.", "ପାଣିପାଗର ପୃଥକ ପ୍ରଭାବ ଉପଲବ୍ଧ ନାହିଁ।")}{" "}
              <Link to="/methodology">{tr("How it works", "କାର୍ଯ୍ୟ ପ୍ରଣାଳୀ")}</Link>
            </div>
          )}
        </div>
      </div>
      <div className="stack district-detail">
        {bt.error ? (
          <ErrorNote error={bt.error} />
        ) : (
          <Figure
            title={tr("Forecast history", "ପୂର୍ବାନୁମାନର ଇତିହାସ")}
            subtitle={
              <>
                {" "}
                {tr("Official yields and reconstructed forecasts at the", "ସରକାରୀ ଅମଳ ଓ ପୂର୍ବ ତଥ୍ୟରୁ ଅନୁମାନ")}{" "}
                {leadName(lead)}
              </>
            }
            table={backtestTable}
            busy={bt.loading}
            footnote={tr(
              "The shaded band shows the 80% interval. Recent forecasts await official yields.",
              "ରଙ୍ଗିନ ଅଞ୍ଚଳ 80% ସୀମା ଦେଖାଏ। ନୂଆ ଅନୁମାନ ପାଇଁ ସରକାରୀ ତଥ୍ୟ ଆସିନାହିଁ।",
            )}
          >
            <ul className="legend">
              <LegendLine color="var(--series-1)" label={official} />
              <LegendLine color="var(--series-2)" label={predicted} />
              <LegendRect color="var(--band-2)" label={range} />
            </ul>
            <LineChart
              ariaLabel={`${tr("Kharif rice yields and forecasts for", "ଖରିଫ ଅମଳ ଓ ଅନୁମାନ")} ${districtName(d)}`}
              formatY={(v) => v.toFixed(1)}
              series={[
                { id: "actual", label: official, color: "var(--series-1)", dots: true, points: actualPts },
                { id: "forecast", label: predicted, color: "var(--series-2)", dots: true, points: forecastPts },
              ]}
              band={{ color: "var(--band-2)", points: bandPts }}
              tooltip={(x) => {
                const r = rows.find((row) => row.year === x);
                const f = futureForLead.find((ff) => ff.year === x);
                const fcVal = r?.forecast ?? f?.forecast_t_ha ?? null;
                const lo = r?.lo80 ?? f?.lo80 ?? null;
                const hi = r?.hi80 ?? f?.hi80 ?? null;
                return {
                  title: `${kharif} ${x}`,
                  rows: [
                    {
                      color: "var(--series-1)",
                      label: official,
                      value: r?.actual != null ? tHa(r.actual) : tr("unpublished", "ଅପ୍ରକାଶିତ"),
                    },
                    { color: "var(--series-2)", label: predicted, value: tHa(fcVal) },
                    {
                      label: range,
                      value: lo != null && hi != null ? `${lo.toFixed(2)}–${hi.toFixed(2)}` : unavailable,
                    },
                    ...(r?.actual && r?.forecast
                      ? [{ label: miss, value: signedPct((r.forecast / r.actual - 1) * 100) }]
                      : []),
                  ],
                };
              }}
            />
          </Figure>
        )}

        <section className="card" aria-labelledby="err-h">
          <h2 id="err-h">{tr("Largest forecast errors", "ସବୁଠାରୁ ବଡ଼ ପୂର୍ବାନୁମାନ ତ୍ରୁଟି")}</h2>
          <p className="sub">
            {month(lead)} ·{" "}
            {tr(
              "Ranked by absolute error. N/A means there was no interval for that year.",
              "ନିରପେକ୍ଷ ତ୍ରୁଟି କ୍ରମରେ। ସୀମା ଉପଲବ୍ଧ ନଥିଲେ ପ୍ରଯୁଜ୍ୟ ନୁହେଁ।",
            )}
          </p>
          {worstMisses.error ? (
            <ErrorNote error={worstMisses.error} />
          ) : !worstMisses.data ? (
            <Loading />
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>{tr("Year", "ବର୍ଷ")}</th>
                    <th className="num">{official} (t/ha)</th>
                    <th className="num">{predicted} (t/ha)</th>
                    <th className="num">{miss} (t/ha)</th>
                    <th className="num">{miss} (%)</th>
                    <th className="num">{tr("Inside 80%", "80% ମଧ୍ୟରେ")}</th>
                  </tr>
                </thead>
                <tbody>
                  {worstMisses.data.worst_misses.map((m) => (
                    <tr key={m.year}>
                      <td>{m.year}</td>
                      <td className="num">{m.actual_t_ha?.toFixed(2) ?? "–"}</td>
                      <td className="num">{m.forecast_t_ha?.toFixed(2) ?? "–"}</td>
                      <td className="num">{m.error_t_ha == null ? "–" : signed(m.error_t_ha)}</td>
                      <td className="num">{signedPct(m.error_pct, 1)}</td>
                      <td className="num">
                        {m.within_80_percent == null
                          ? tr("N/A", "ପ୍ରଯୁଜ୍ୟ ନୁହେଁ")
                          : m.within_80_percent
                            ? tr("Yes", "ହଁ")
                            : tr("No", "ନା")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
        <div className="grid-2">
          <Figure
            title={`${tr("Rainfall through", "ବର୍ଷା ତଥ୍ୟ")} ${month(lead)} ${year}`}
            subtitle={tr(
              "Complete months compared with up to 30 prior years (NASA POWER).",
              "ପୂର୍ଣ୍ଣ ମାସର ବର୍ଷାକୁ ପୂର୍ବ 30 ବର୍ଷ ପର୍ଯ୍ୟନ୍ତ ହାରାହାରି ସହ ତୁଳନା କରାଯାଇଛି (NASA POWER)।",
            )}
            table={rainTable}
            busy={season.loading}
          >
            <ul className="legend">
              <LegendRect color="var(--series-1)" label={`${year} ${tr("rainfall", "ବର୍ଷା")}`} />
              <LegendLine color="var(--ink-2)" label={tr("Prior average", "ପୂର୍ବ ହାରାହାରି")} />
            </ul>
            {season.error ? (
              <ErrorNote error={season.error} />
            ) : months.length ? (
              <RainColumns months={months} />
            ) : (
              <p className="muted small">{tr("No complete months yet.", "ଏପର୍ଯ୍ୟନ୍ତ କୌଣସି ପୂର୍ଣ୍ଣ ମାସ ନାହିଁ।")}</p>
            )}
          </Figure>
          <LiveWeather slug={slug} />
        </div>

        {forecast && <FieldContext slug={slug} cutoff={forecast.issued_after} />}

        {meta.data.features.market_prices && (
          <MarketPrices slug={slug} districtName={districtName(d)} commodities={meta.data.commodities} />
        )}

        <CropExplorer slug={slug} crops={d.crops} />
      </div>
    </>
  );
}

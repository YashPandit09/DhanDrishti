import { api } from "../api";
import { ErrorNote, Loading } from "../components/State";
import { dateLabel, signedPct } from "../format";
import { useAsync } from "../hooks";
import { month, tr } from "../i18n";

const leads = ["Jul", "Aug", "Sep", "Oct", "Nov"];
const pct = (v: number) => Math.round(v * 100) + "%";
function Skill({ value }: { value: number | undefined }) {
  if (value == null) return <td className="num">–</td>;
  return <td className={"num " + (value > 0 ? "delta-up" : "delta-down")}>{signedPct(value * 100, 1)}</td>;
}

export default function Methodology() {
  const card = useAsync(api.modelCard, []);
  if (card.error) return <ErrorNote error={card.error} />;
  if (!card.data) return <Loading />;
  const c = card.data,
    ch = c.chosen;
  const trend = c.candidates.find((x) => x.key === "trend|none|w=all")!;
  const model = (key: string) =>
    ({ trend: tr("Trend", "ଧାରା"), ridge: "Ridge", lgbm: "LightGBM", ensemble: tr("Ensemble", "ମିଶ୍ରଣ") })[
      key.split("|")[0]
    ] ?? key;
  const features: Record<string, string> = {
    none: tr("None", "ନାହିଁ"),
    monthly: tr("Monthly", "ମାସିକ"),
    compact: tr("Seasonal", "ଋତୁକାଳୀନ"),
  };
  const total = leads.reduce((sum, l) => sum + ch.test_by_lead[l].n, 0);
  const period = c.protocol.test_seasons[0] + "–" + c.protocol.test_seasons.at(-1);
  const aggregate = (values: number[]) => values.reduce((sum, x) => sum + x * x, 0);
  const skill =
    1 - aggregate(leads.map((l) => ch.test_by_lead[l].rmse)) / aggregate(leads.map((l) => trend.by_lead[l].test.rmse));
  const coverage = leads.map((l) => ch.coverage[l]["80"].coverage);
  return (
    <>
      <header className="page-head">
        <div className="eyebrow">
          {tr("Model evaluation", "ମଡେଲ୍ ମୂଲ୍ୟାୟନ")} · {period}
        </div>
        <h1>{tr("How DhanDrishti forecasts yields", "DhanDrishti ଅମଳ କିପରି ଅନୁମାନ କରେ")}</h1>
        <p>
          {total.toLocaleString("en-IN")}{" "}
          {tr("historical district forecasts across five monthly cutoffs", "ପୂର୍ବ ଜିଲ୍ଲା ଅନୁମାନ, ପାଞ୍ଚଟି ମାସ ଶେଷରେ")} ·{" "}
          {tr("Updated", "ଅଦ୍ୟତନ")} {dateLabel(c.generated_at.slice(0, 10))}
        </p>
      </header>
      <div className="stack">
        <section className="card">
          <h2>{tr("Does weather improve the forecast?", "ପାଣିପାଗ ତଥ୍ୟ ଅନୁମାନରେ ସୁଧାର ଆଣେ କି?")}</h2>
          <p>
            {tr(
              "Positive values mean lower mean squared error (MSE) than the district trend. Negative values mean higher error.",
              "ଧନାତ୍ମକ ମୂଲ୍ୟ ଅର୍ଥ ଜିଲ୍ଲା ଧାରା ତୁଳନାରେ କମ୍ ବର୍ଗ ତ୍ରୁଟି (MSE)। ଋଣାତ୍ମକ ମୂଲ୍ୟ ଅଧିକ ତ୍ରୁଟି ଦର୍ଶାଏ।",
            )}
          </p>
          <div className="table-wrap">
            <table className="results">
              <thead>
                <tr>
                  <th>{tr("Month end", "ମାସ ଶେଷ")}</th>
                  <th className="num">{tr("District RMSE", "ଜିଲ୍ଲା RMSE")}</th>
                  <th className="num">{tr("District MAPE", "ଜିଲ୍ଲା MAPE")}</th>
                  <th className="num">{tr("District skill", "ଜିଲ୍ଲା ଦକ୍ଷତା")}</th>
                  <th className="num">{tr("State RMSE", "ରାଜ୍ୟ RMSE")}</th>
                  <th className="num">{tr("State skill", "ରାଜ୍ୟ ଦକ୍ଷତା")}</th>
                  <th className="num">{tr("80% coverage", "80% ସୀମାରେ")}</th>
                  <th className="num">{tr("90% coverage", "90% ସୀମାରେ")}</th>
                  <th>{tr("Used now", "ଏବେ ବ୍ୟବହୃତ")}</th>
                </tr>
              </thead>
              <tbody>
                {leads.map((l) => (
                  <tr key={l}>
                    <th scope="row">{month(l)}</th>
                    <td className="num">{ch.test_by_lead[l].rmse.toFixed(3)}</td>
                    <td className="num">{ch.test_by_lead[l].mape.toFixed(1)}%</td>
                    <Skill value={ch.test_by_lead[l].skill_vs_trend} />
                    <td className="num">{ch.state_test_by_lead[l].rmse.toFixed(3)}</td>
                    <Skill value={ch.state_test_by_lead[l].skill_vs_trend} />
                    <td className="num">{pct(ch.coverage[l]["80"].coverage)}</td>
                    <td className="num">{pct(ch.coverage[l]["90"].coverage)}</td>
                    <td>{model(ch.current_choice[l])}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="sub">
            {tr(
              "RMSE is in tonnes per hectare. MAPE is mean absolute percentage error. Skill is the percentage reduction in MSE.",
              "RMSE ଟନ୍ ପ୍ରତି ହେକ୍ଟରରେ। MAPE ହେଉଛି ହାରାହାରି ନିରପେକ୍ଷ ଶତକଡ଼ା ତ୍ରୁଟି। ଦକ୍ଷତା ହେଉଛି MSE ର ଶତକଡ଼ା ହ୍ରାସ।",
            )}
          </p>
          <div className="notice">
            <strong>
              {tr("District skill across all months", "ସବୁ ମାସର ଜିଲ୍ଲା ଦକ୍ଷତା")} {signedPct(skill * 100, 1)}
            </strong>{" "}
            ·{" "}
            {tr(
              "The last column shows today’s selection. The historical model could change every season.",
              "ଶେଷ ସ୍ତମ୍ଭରେ ବର୍ତ୍ତମାନର ଚୟନ ଅଛି। ପୂର୍ବରୁ ପ୍ରତି ଋତୁରେ ମଡେଲ୍ ବଦଳିପାରୁଥିଲା।",
            )}
          </div>
        </section>
        <div className="grid-2">
          <section className="card">
            <h2>{tr("From past harvests to a forecast", "ପୂର୍ବ ଅମଳରୁ ଅନୁମାନ")}</h2>
            <p>
              {c.data.districts} {tr("districts", "ଜିଲ୍ଲା")} · {c.data.first_season}–
              {c.data.last_season_with_official_yield} · {c.data.district_seasons}{" "}
              {tr("district-seasons", "ଜିଲ୍ଲା ଋତୁ")}
            </p>
            <p>
              {tr(
                "A Huber regression estimates each district’s trend from earlier harvests. Ridge and LightGBM estimate deviations using rainfall, soil moisture, heat and cyclones. Monthly normals use up to 30 earlier years since 1991.",
                "Huber ରିଗ୍ରେସନ୍ ପୂର୍ବ ଅମଳରୁ ଜିଲ୍ଲାର ଧାରା ନିର୍ଣ୍ଣୟ କରେ। Ridge ଓ LightGBM ବର୍ଷା, ମାଟିର ଆର୍ଦ୍ରତା, ଗରମ ଓ ବାତ୍ୟା ଆଧାରରେ ତଫାତ ଆକଳନ କରନ୍ତି। 1991ରୁ ପୂର୍ବ 30 ବର୍ଷ ପର୍ଯ୍ୟନ୍ତ ତଥ୍ୟରୁ ମାସିକ ହାରାହାରି ନିଆଯାଏ।",
              )}
            </p>
            <p>
              {tr(
                "For each month, the lowest MSE over the preceding eight seasons selects the trend, Ridge, LightGBM or their average. The statewide estimate weights districts by the latest known rice area.",
                "ପ୍ରତି ମାସ ପାଇଁ ପୂର୍ବ ଆଠ ଋତୁର ସବୁଠାରୁ କମ୍ MSE ଅନୁସାରେ ଧାରା, Ridge, LightGBM କିମ୍ବା ସେମାନଙ୍କ ହାରାହାରି ବଛାଯାଏ। ରାଜ୍ୟ ଅନୁମାନରେ ଧାନ ଚାଷ ଜମି ଅନୁପାତ ବ୍ୟବହାର ହୁଏ।",
              )}
            </p>
          </section>
          <section className="card">
            <h2>{tr("Reading the intervals", "ଅନୁମାନ ସୀମା ବୁଝନ୍ତୁ")}</h2>
            <p>
              {tr(
                "Rolling conformal intervals use relative errors for the same month over up to ten previous seasons. The state gets a separate interval.",
                "ପୂର୍ବ ଦଶ ଋତୁ ପର୍ଯ୍ୟନ୍ତ ସମାନ ମାସର ଆପେକ୍ଷିକ ତ୍ରୁଟିରୁ ଅନୁମାନ ସୀମା ନିର୍ଣ୍ଣୟ କରାଯାଏ। ରାଜ୍ୟ ପାଇଁ ସୀମା ଅଲଗା।",
              )}
            </p>
            <p>
              {tr("Share of observed district yields inside the 80% range", "80% ସୀମା ମଧ୍ୟରେ ଥିବା ଜିଲ୍ଲା ଅମଳର ଅଂଶ")} ·{" "}
              <strong>
                {pct(Math.min(...coverage))}–{pct(Math.max(...coverage))}
              </strong>
              .{" "}
              {tr(
                "Wide intervals can cover many outcomes even when a point estimate misses by a lot.",
                "ଅନୁମାନରେ ବଡ଼ ତ୍ରୁଟି ଥିଲେ ମଧ୍ୟ ପ୍ରଶସ୍ତ ସୀମା ମଧ୍ୟରେ ଅନେକ ଫଳାଫଳ ରହିପାରେ।",
              )}
            </p>
            <p>
              {tr(
                "Local storms, irrigation, planting dates and crop varieties can all affect yield beyond what these inputs capture.",
                "ସ୍ଥାନୀୟ ଝଡ଼, ଜଳସେଚନ, ବୁଣା ସମୟ ଓ ଫସଲ କିସମର ସମସ୍ତ ପ୍ରଭାବ ଏଥିରେ ଧରାଯାଏ ନାହିଁ।",
              )}
            </p>
          </section>
        </div>
        <section className="card">
          <h2>{tr("Evaluation limits", "ମୂଲ୍ୟାୟନର ସୀମା")}</h2>
          <p>
            {tr(
              "Each season uses earlier yields and weather through the selected month. The selection rule changed after the first test results were seen, so 2015–24 is a retrospective comparison. Weather and cyclone archives may contain later revisions.",
              "ପ୍ରତି ଋତୁ ପାଇଁ ପୂର୍ବ ଅମଳ ଓ ଚୟନିତ ମାସ ପର୍ଯ୍ୟନ୍ତ ପାଣିପାଗ ନିଆଯାଏ। ପ୍ରଥମ ପରୀକ୍ଷା ଫଳ ଦେଖିବା ପରେ ଚୟନ ନିୟମ ବଦଳିଛି। ତେଣୁ 2015–24 ଏକ ପୂର୍ବ ତଥ୍ୟ ତୁଳନା। ପାଣିପାଗ ଓ ବାତ୍ୟା ତଥ୍ୟ ପରେ ସଂଶୋଧିତ ହୋଇଥାଇପାରେ।",
            )}
          </p>
          <p>
            {tr("Original validation pick", "ପ୍ରଥମ ଚୟନ")} <code>{ch.fixed_split_protocol.would_have_chosen}</code> ·
            RMSE {ch.fixed_split_protocol.test_rmse_mean.toFixed(3)} t/ha
          </p>
          <p className="small">
            {tr("Reference RMSE (t/ha)", "ତୁଳନା ପାଇଁ RMSE (t/ha)")} · {model("trend")} {trend.test_rmse_mean.toFixed(3)}{" "}
            · {tr("Last harvest", "ଗତ ଅମଳ")} {c.baselines.persistence.test.rmse.toFixed(3)} ·{" "}
            {tr("Five-year mean", "ପାଞ୍ଚ ବର୍ଷ ହାରାହାରି")} {c.baselines.mean5.test.rmse.toFixed(3)}
          </p>
        </section>
        <section className="card">
          <h2>{tr("All candidate models", "ସମସ୍ତ ପରୀକ୍ଷିତ ମଡେଲ୍")}</h2>
          <p className="sub">
            {tr("Mean RMSE across monthly cutoffs (t/ha)", "ସବୁ ମାସର ହାରାହାରି RMSE (ଟନ୍ ପ୍ରତି ହେକ୍ଟର)")}
          </p>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>{tr("Model", "ମଡେଲ୍")}</th>
                  <th>{tr("Features", "ବିଶେଷତା")}</th>
                  <th>{tr("Trend years", "ଧାରା ବର୍ଷ")}</th>
                  <th className="num">2006–2014</th>
                  <th className="num">{period}</th>
                  <th>{tr("In pool", "ଚୟନ ତାଲିକାରେ")}</th>
                </tr>
              </thead>
              <tbody>
                {[...c.candidates]
                  .sort((a, b) => a.test_rmse_mean - b.test_rmse_mean)
                  .map((x) => (
                    <tr key={x.key}>
                      <td>{model(x.model)}</td>
                      <td>{features[x.features] ?? x.features}</td>
                      <td>{x.trend_window ?? tr("All", "ସବୁ")}</td>
                      <td className="num">{x.validation_rmse_mean.toFixed(3)}</td>
                      <td className="num">{x.test_rmse_mean.toFixed(3)}</td>
                      <td>{x.in_selection_pool ? tr("Yes", "ହଁ") : tr("No", "ନା")}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </section>
        <p>
          DES / UPAg · NASA POWER ({tr("through", "ପର୍ଯ୍ୟନ୍ତ")} {dateLabel(c.data.weather_through)}) · NOAA IBTrACS ·
          geoBoundaries
          <br />
          {c.flagged_rows.length} {tr("unusual observations retained", "ଅସାଧାରଣ ତଥ୍ୟ ରଖାଯାଇଛି")} ·{" "}
          <a href="https://github.com/YashPandit09/DhanDrishti/blob/main/docs/MODEL_CARD.md">
            {tr("Full model card", "ସମ୍ପୂର୍ଣ୍ଣ ମଡେଲ୍ ତଥ୍ୟ")} ↗
          </a>
        </p>
      </div>
    </>
  );
}

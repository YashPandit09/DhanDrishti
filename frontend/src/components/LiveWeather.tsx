import { useState } from "react";
import { tr } from "../i18n";
import { api } from "../api";
import { weekday } from "../format";
import { useAsync } from "../hooks";

export function LiveWeather({ slug }: { slug: string }) {
  const [attempt, retry] = useState(0);
  const live = useAsync((s) => api.liveWeather(slug, s), [slug, attempt]);
  return (
    <section className="card" aria-labelledby="live-h">
      <h2 id="live-h">
        {live.data?.stale ? tr("Last available weather", "ଶେଷ ଉପଲବ୍ଧ ପାଣିପାଗ") : tr("Next 7 days", "ଆଗାମୀ 7 ଦିନ")}
      </h2>
      <p className="sub">
        {tr(
          "Weather near the district centre, separate from the yield forecast.",
          "ଜିଲ୍ଲା ମଧ୍ୟଭାଗର ପାଣିପାଗ। ଅମଳ ଗଣନାରେ ବ୍ୟବହାର ହୁଏ ନାହିଁ।",
        )}
      </p>
      {live.error ? (
        <p className="muted small">
          {tr("Weather temporarily unavailable.", "ପାଣିପାଗ ତଥ୍ୟ ଏବେ ମିଳୁନାହିଁ।")}{" "}
          <button className="btn-link" onClick={() => retry((n) => n + 1)}>
            {tr("Retry", "ପୁଣି ଚେଷ୍ଟା")}
          </button>
        </p>
      ) : !live.data ? (
        <p className="muted small">{tr("Loading…", "ଲୋଡ୍ ହେଉଛି…")}</p>
      ) : (
        <>
          {live.data.stale && (
            <p className="notice" role="status">
              {tr("Update failed. Showing saved weather from", "ନୂଆ ତଥ୍ୟ ମିଳୁନାହିଁ। ସଞ୍ଚିତ ପାଣିପାଗ ସମୟ")}{" "}
              {new Date(live.data.fetched_at).toLocaleString(tr("en-IN", "or-IN"), {
                timeZone: "Asia/Kolkata",
                dateStyle: "medium",
                timeStyle: "short",
              })}{" "}
              IST
            </p>
          )}
          <div className="days">
            {live.data.days.map((d) => (
              <div className="day" key={d.date}>
                <div className="d">{weekday(d.date)}</div>
                <div className="r">{d.rain_mm == null ? "–" : `${d.rain_mm.toFixed(d.rain_mm < 10 ? 1 : 0)} mm`}</div>
                <div className="muted small">
                  {d.rain_probability_pct == null ? "" : `${d.rain_probability_pct}% ${tr("chance", "ସମ୍ଭାବନା")}`}
                </div>
                <div className="small">
                  {d.tmax_c == null ? "–" : Math.round(d.tmax_c)}° / {d.tmin_c == null ? "–" : Math.round(d.tmin_c)}°
                </div>
              </div>
            ))}
          </div>
          <p className="muted small" style={{ marginBottom: 0 }}>
            {tr("Weather data by", "ପାଣିପାଗ ତଥ୍ୟ")}{" "}
            {live.data.provider === "met-no" ? (
              <a href="https://api.met.no/weatherapi/locationforecast/2.0/documentation">MET Norway</a>
            ) : (
              <a href="https://open-meteo.com/">Open-Meteo.com</a>
            )}{" "}
            (<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>).
            {live.data.provider === "met-no" && tr(
              " Each day combines four 6-hour forecasts starting at 05:30 IST.",
              " ପ୍ରତି ଦିନର ତଥ୍ୟ ସକାଳ 05:30 IST ରୁ ଆରମ୍ଭ ହେଉଥିବା ଚାରୋଟି 6 ଘଣ୍ଟିଆ ପୂର୍ବାନୁମାନରୁ ଗଣନା କରାଯାଇଛି।",
            )}
          </p>
        </>
      )}
    </section>
  );
}

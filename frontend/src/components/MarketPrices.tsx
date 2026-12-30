import { useState } from "react";
import { tr, cropLabel } from "../i18n";
import { api } from "../api";
import { integer } from "../format";
import { useAsync } from "../hooks";

export function MarketPrices({
  slug,
  districtName,
  commodities,
}: {
  slug: string;
  districtName: string;
  commodities: Record<string, string>;
}) {
  const [commodity, setCommodity] = useState("paddy");
  const prices = useAsync((s) => api.marketPrices(slug, commodity, s), [slug, commodity]);
  const local = prices.data?.district_markets ?? [];
  const rows = local.length ? local : (prices.data?.state_markets ?? []);
  return (
    <section className="card" aria-labelledby="mandi-h">
      <div className="card-head">
        <div>
          <h2 id="mandi-h">{tr("Reported mandi prices", "ମଣ୍ଡି ଦର")}</h2>
          {rows.length > 0 && (
            <p className="sub">
              {local.length ? districtName : tr("Odisha markets", "ଓଡ଼ିଶା ମଣ୍ଡି")} · ₹{" "}
              {tr("per quintal", "ପ୍ରତି କ୍ୱିଣ୍ଟାଲ")}
            </p>
          )}
        </div>
        <label className="field">
          {tr("Commodity", "ଫସଲ")}
          <select value={commodity} onChange={(e) => setCommodity(e.target.value)}>
            {Object.entries(commodities).map(([k, v]) => (
              <option key={k} value={k}>
                {cropLabel(v)}
              </option>
            ))}
          </select>
        </label>
      </div>
      {prices.error ? (
        <p className="muted small">{tr("Prices are temporarily unavailable.", "ଦର ଏବେ ଉପଲବ୍ଧ ନାହିଁ।")}</p>
      ) : !prices.data ? (
        <p className="muted small">{tr("Loading…", "ଲୋଡ୍ ହେଉଛି…")}</p>
      ) : rows.length === 0 ? (
        <p className="muted small">{tr("No arrivals reported today for this commodity.", "ଏହି ଫସଲର ଦର ମିଳିନାହିଁ।")}</p>
      ) : (
        <div className={`table-wrap${prices.loading ? " loading-fade" : ""}`}>
          <table>
            <thead>
              <tr>
                <th>{tr("Market", "ମଣ୍ଡି")}</th>
                <th>{tr("Variety", "କିସମ")}</th>
                <th className="num">{tr("Min", "ସର୍ବନିମ୍ନ")}</th>
                <th className="num">{tr("Modal", "ପ୍ରଚଳିତ")}</th>
                <th className="num">{tr("Max", "ସର୍ବାଧିକ")}</th>
                <th>{tr("Date", "ତାରିଖ")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={`${r.market}-${r.variety}-${r.arrival_date}`}>
                  <td>
                    {r.market}
                    {local.length ? "" : <span className="muted small"> · {r.district}</span>}
                  </td>
                  <td>{r.variety}</td>
                  <td className="num">{integer(r.min_price)}</td>
                  <td className="num">
                    <strong>{integer(r.modal_price)}</strong>
                  </td>
                  <td className="num">{integer(r.max_price)}</td>
                  <td>{r.arrival_date}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="muted small" style={{ marginBottom: 0 }}>
        {tr("Source", "ଉତ୍ସ")} · Agmarknet / data.gov.in (GODL-India)
      </p>
    </section>
  );
}

import water from "../water.json";
import vegetation from "../vegetation.json";
import { tr } from "../i18n";
import { dateLabel, integer } from "../format";

export function FieldContext({ slug, cutoff }: { slug: string; cutoff: string }) {
  const year = cutoff.slice(0, 4);
  const history = vegetation[slug as keyof typeof vegetation] ?? [];
  const samples = history.filter((row) => row.end.startsWith(year) && row.end <= cutoff && row.processed <= cutoff);
  const irrigation = water.paddy2023[slug as keyof typeof water.paddy2023];
  return (
    <div className="grid-2">
      <section className="card" aria-labelledby="sat-h">
        <h2 id="sat-h">
          {tr("Satellite vegetation", "ଉପଗ୍ରହରୁ ସବୁଜିମା")} · {year}
        </h2>
        <p className="sub">
          {tr(
            "16-day MODIS composites near the district centre. Higher values generally indicate greener vegetation. The sample includes all land cover and does not isolate rice.",
            "ଜିଲ୍ଲା ମଧ୍ୟଭାଗର 16 ଦିନର MODIS ତଥ୍ୟ। ଅଧିକ ମୂଲ୍ୟ ସାଧାରଣତଃ ଅଧିକ ସବୁଜିମା ଦର୍ଶାଏ। ନମୁନାରେ ଧାନ ସହ ଅନ୍ୟ ଭୂମି ବି ଅଛି।",
          )}
        </p>
        {samples.length ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>{tr("Period end", "ଅବଧି ଶେଷ")}</th>
                  <th className="num">NDVI</th>
                  <th className="num">EVI</th>
                  <th className="num">{tr("Good pixels", "ଭଲ ପିକ୍ସେଲ୍")}</th>
                </tr>
              </thead>
              <tbody>
                {samples.map((row) => (
                  <tr key={row.end}>
                    <td>{dateLabel(row.end)}</td>
                    <td className="num">{row.ndvi?.toFixed(3) ?? "–"}</td>
                    <td className="num">{row.evi?.toFixed(3) ?? "–"}</td>
                    <td className="num">{row.pixels}/81</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p>
            {tr(
              "No late-season sample for this cutoff. See October or November 2025–26.",
              "ଏହି ସମୟ ପାଇଁ ନମୁନା ନାହିଁ। 2025 କିମ୍ବା 2026 ଅକ୍ଟୋବର ଓ ନଭେମ୍ବର ଦେଖନ୍ତୁ।",
            )}
          </p>
        )}
        <p className="sub">
          <a href="https://doi.org/10.5067/MODIS/MOD13Q1.061">NASA MOD13Q1</a> ·{" "}
          {tr(
            "Median of good pixels in a 9 × 9 grid. A dash means no pixels passed quality checks. Excluded from training.",
            "9 × 9 ଗ୍ରିଡର ଭଲ ପିକ୍ସେଲ୍‌ର ମଧ୍ୟକ। ଯୋଗ୍ୟ ପିକ୍ସେଲ୍ ନଥିଲେ ଡ୍ୟାସ୍ ଦେଖାଯାଏ। ମଡେଲ୍ ଶିକ୍ଷଣରେ ବ୍ୟବହୃତ ହୁଏ ନାହିଁ।",
          )}
        </p>
      </section>
      <section className="card">
        <h2>{tr("Water & irrigation", "ଜଳ ଓ ଜଳସେଚନ")}</h2>
        <p className="sub">
          {tr("District paddy area irrigated in Kharif 2023", "ଖରିଫ 2023ରେ ଜିଲ୍ଲାର ଜଳସେଚିତ ଧାନ ଜମି")}
        </p>
        <strong className="tile-value">{integer(irrigation)} ha</strong>
        <p className="sub">
          <a href="https://agri.odisha.gov.in/sites/default/files/2025-05/OAS%20A4.pdf">
            {tr("Odisha Agriculture Statistics 2023–24", "ଓଡ଼ିଶା କୃଷି ପରିସଂଖ୍ୟାନ 2023–24")}
          </a>
        </p>
        {cutoff >= "2025-10-31" && (
          <details>
            <summary>
              {tr("Odisha reservoir storage", "ଓଡ଼ିଶା ଜଳଭଣ୍ଡାରର ଜଳ ସଞ୍ଚୟ")} · {dateLabel("2025-10-31")}
            </summary>
            <p className="sub">
              {tr(
                "Available live storage as a share of capacity, statewide.",
                "ରାଜ୍ୟରେ ବ୍ୟବହାରଯୋଗ୍ୟ ସଞ୍ଚୟ କ୍ଷମତାର ଶତକଡ଼ା ଅଂଶ।",
              )}
            </p>
            <table>
              <tbody>
                {Object.entries(water.storage2025).map(([name, pct]) => (
                  <tr key={name}>
                    <th scope="row">{name}</th>
                    <td className="num">{pct.toFixed(1)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <a href="https://dowr.odisha.gov.in/sites/default/files/2025-10/DoWR%20Flood%20Bulletin_31.10.2025.pdf#page=3">
              {tr("Odisha Water Resources bulletin", "ଓଡ଼ିଶା ଜଳ ସମ୍ପଦ ବୁଲେଟିନ୍")}
            </a>
          </details>
        )}
        <p className="sub">
          {tr(
            "Historical context only. These records do not enter the forecast.",
            "ଏଗୁଡ଼ିକ ଐତିହାସିକ ତଥ୍ୟ। ଅମଳ ଅନୁମାନରେ ବ୍ୟବହାର ହୁଏ ନାହିଁ।",
          )}
        </p>
      </section>
    </div>
  );
}

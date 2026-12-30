import { tr } from "../i18n";
const repo = "https://github.com/YashPandit09/DhanDrishti";
export default function About() {
  return (
    <>
      <header className="page-head">
        <div className="eyebrow">{tr("Origins & credits", "ପୃଷ୍ଠଭୂମି ଓ କୃତଜ୍ଞତା")}</div>
        <h1>{tr("About DhanDrishti", "DhanDrishti ବିଷୟରେ")}</h1>
        <p>
          {tr(
            "An open project tracking Kharif rice yield across Odisha’s 30 districts.",
            "ଓଡ଼ିଶାର 30ଟି ଜିଲ୍ଲାର ଖରିଫ ଚାଉଳ ଅମଳ ବିଷୟରେ ଏକ ମୁକ୍ତ ପ୍ରକଳ୍ପ।",
          )}
        </p>
      </header>
      <div className="stack">
        <section className="card">
          <h2>{tr("Where it started", "ଆରମ୍ଭ")}</h2>
          <p>
            {tr(
              "Our team, including Shaunak Rane and Yash Pandit, built the first prototype for the Government of Odisha’s Smart India Hackathon 2025 challenge SIH25044.",
              "ଶୌନକ ରାଣେ ଓ ଯଶ ପଣ୍ଡିତଙ୍କ ସମେତ ଆମ ଦଳ ସ୍ମାର୍ଟ ଇଣ୍ଡିଆ ହ୍ୟାକାଥନ୍ 2025ରେ ଓଡ଼ିଶା ସରକାରଙ୍କ SIH25044 ପାଇଁ ପ୍ରଥମ ନମୁନା ତିଆରି କରିଥିଲା।",
            )}
          </p>
          <p>
            {tr(
              "This rebuild uses public weather records and official crop statistics. You can compare each estimate with previous harvests, inspect the uncertainty and rerun the evaluation.",
              "ଏହି ନୂଆ ସଂସ୍କରଣ ସରକାରୀ ଫସଲ ତଥ୍ୟ ଓ ସାର୍ବଜନୀନ ପାଣିପାଗ ତଥ୍ୟ ବ୍ୟବହାର କରେ। ପୂର୍ବ ଅମଳ ସହ ତୁଳନା କରନ୍ତୁ ଓ ମୂଲ୍ୟାୟନ ପୁଣି ଚଲାନ୍ତୁ।",
            )}
          </p>
          <a href={repo + "/blob/main/CREDITS.md"}>{tr("Team and sources", "ଦଳ ଓ ଉତ୍ସ")} ↗</a>
        </section>
        <div className="grid-2">
          <section className="card">
            <h2>{tr("Open source", "ମୁକ୍ତ ଉତ୍ସ")}</h2>
            <p>
              {tr(
                "The code uses the MIT licence. Each dataset retains its own terms.",
                "କୋଡ୍ MIT ଲାଇସେନ୍ସ ଅଧୀନରେ ଅଛି। ପ୍ରତ୍ୟେକ ତଥ୍ୟ ଉତ୍ସର ନିଜସ୍ୱ ସର୍ତ୍ତ ରହିଛି।",
              )}
            </p>
            <a href={repo + "/blob/main/data/README.md"}>{tr("Data licences", "ତଥ୍ୟ ଲାଇସେନ୍ସ")}</a> ·{" "}
            <a href={repo + "/security/advisories/new"}>
              {tr("Report a security issue privately", "ଗୋପନୀୟ ଭାବେ ସୁରକ୍ଷା ସମସ୍ୟା ଜଣାନ୍ତୁ")}
            </a>
          </section>
          <section className="card">
            <h2>{tr("Using these forecasts", "ଅନୁମାନର ବ୍ୟବହାର")}</h2>
            <p>
              {tr(
                "These district estimates carry uncertainty. For decisions about your farm, consult your local agriculture extension officer. Official statistics are labelled separately.",
                "ଜିଲ୍ଲା ଅନୁମାନରେ ଅନିଶ୍ଚିତତା ରହିଛି। ଚାଷ ସମ୍ବନ୍ଧୀୟ ନିଷ୍ପତ୍ତି ପାଇଁ ସ୍ଥାନୀୟ କୃଷି ଅଧିକାରୀଙ୍କ ପରାମର୍ଶ ନିଅନ୍ତୁ। ସରକାରୀ ପରିସଂଖ୍ୟାନ ପୃଥକ ଭାବେ ଚିହ୍ନିତ।",
              )}
            </p>
          </section>
        </div>
      </div>
    </>
  );
}

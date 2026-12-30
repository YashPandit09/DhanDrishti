import { tr } from "../i18n";
import { Link } from "react-router";

export default function NotFound() {
  return (
    <div className="page-head">
      <h1>{tr("We couldn't find that page", "ଏହି ପୃଷ୍ଠା ମିଳିଲା ନାହିଁ")}</h1>
      <p>
        {tr(
          "That link may be outdated or mistyped. Head back to the Odisha Kharif outlook to explore all 30 districts.",
          "ସମସ୍ତ 30ଟି ଜିଲ୍ଲା ଦେଖିବାକୁ ଖରିଫ ପୂର୍ବାନୁମାନକୁ ଫେରନ୍ତୁ।",
        )}
      </p>
      <div className="tag-row" style={{ marginTop: 12 }}>
        <Link className="district-chip" to="/">
          ← {tr("Go to Outlook", "ପୂର୍ବାନୁମାନକୁ ଫେରନ୍ତୁ")}
        </Link>
      </div>
    </div>
  );
}

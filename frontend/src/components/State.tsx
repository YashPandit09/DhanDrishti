import { Link } from "react-router";
import { ApiError } from "../api";

import { tr } from "../i18n";
export function Loading({ label = tr("Loading…", "ଲୋଡ୍ ହେଉଛି…") }: { label?: string }) {
  return (
    <p className="state-msg" role="status" aria-live="polite">
      {label}
    </p>
  );
}

export function ErrorNote({ error }: { error: Error }) {
  const notFound = error instanceof ApiError && error.status === 404;
  return (
    <div className="notice warn" role="alert" style={{ margin: "24px 0" }}>
      <strong>
        {notFound ? tr("Not found.", "ମିଳିଲା ନାହିଁ।") : tr("Unable to load data.", "ତଥ୍ୟ ଲୋଡ୍ ହୋଇପାରିଲା ନାହିଁ।")}
      </strong>{" "}
      {notFound ? (
        <Link to="/">{tr("Back to the outlook", "ପୂର୍ବାନୁମାନକୁ ଫେରନ୍ତୁ")}</Link>
      ) : (
        <button className="btn-link" onClick={() => window.location.reload()}>
          {tr("Try again", "ପୁଣି ଚେଷ୍ଟା କରନ୍ତୁ")}
        </button>
      )}
    </div>
  );
}

export function WarningIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="var(--serious)" d="M12 2 1 21h22L12 2Zm0 6 7.5 11h-15L12 8Z" />
      <path fill="var(--serious)" d="M11 11h2v4h-2zM11 16.5h2v2h-2z" />
    </svg>
  );
}

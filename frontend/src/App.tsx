import { lazy, Suspense, useState, useEffect } from "react";
import { NavLink, Route, Routes, useLocation } from "react-router";
import { currentTheme, saveTheme } from "./theme";
import { currentLang, saveLang, tr } from "./i18n";

const Overview = lazy(() => import("./pages/Overview"));
const DistrictPage = lazy(() => import("./pages/District"));
const Methodology = lazy(() => import("./pages/Methodology"));
const About = lazy(() => import("./pages/About"));
const NotFound = lazy(() => import("./pages/NotFound"));

export default function App() {
  const [lang, setLang] = useState(currentLang);
  const [theme, setTheme] = useState(currentTheme);
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  useEffect(() => {
    document.title = tr("DhanDrishti · Odisha rice outlook", "DhanDrishti · ଓଡ଼ିଶାର ଚାଉଳ ଅମଳ ଅନୁମାନ");
  }, [lang]);
  const dark = theme === "dark";
  const nextLang = lang === "en" ? "or" : "en";
  return (
    <>
      <a className="skip-link" href="#main">
        {tr("Skip to content", "ମୁଖ୍ୟ ବିଷୟକୁ ଯାଆନ୍ତୁ")}
      </a>
      <header className="mast">
        <div className="container">
          <NavLink className="brand" to="/">
            <img alt="" src="/favicon.svg" width="36" height="40" />
            DhanDrishti
          </NavLink>
          <nav aria-label={tr("Main", "ମୁଖ୍ୟ")}>
            <NavLink to="/" end>
              {tr("Outlook", "ପୂର୍ବାନୁମାନ")}
            </NavLink>
            <NavLink to="/methodology">{tr("How it works", "କାର୍ଯ୍ୟ ପ୍ରଣାଳୀ")}</NavLink>
            <NavLink to="/about">{tr("About", "ପରିଚୟ")}</NavLink>
          </nav>
          <div className="tools">
            <button
              lang={nextLang}
              aria-label={tr("Switch to Odia", "Switch to English")}
              onClick={() => {
                saveLang(nextLang);
                setLang(nextLang);
              }}
            >
              {tr("ଓଡ଼ିଆ", "English")}
            </button>
            <button
              aria-label={dark ? tr("Light theme", "ହାଲୁକା ରଙ୍ଗ") : tr("Dark theme", "ଗାଢ଼ ରଙ୍ଗ")}
              onClick={() => {
                const value = dark ? "light" : "dark";
                saveTheme(value);
                setTheme(value);
              }}
            >
              <svg
                width="19"
                height="19"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.65"
                strokeLinecap="round"
                aria-hidden="true"
              >
                {dark ? (
                  <>
                    <circle cx="12" cy="12" r="4" />
                    <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5" />
                  </>
                ) : (
                  <path d="M20.5 14.3A9 9 0 0 1 9.7 3.5a9 9 0 1 0 10.8 10.8Z" />
                )}
              </svg>
            </button>
          </div>
        </div>
      </header>
      <main id="main" className="container" key={lang}>
        <Suspense fallback={<p role="status">{tr("Loading…", "ଲୋଡ୍ ହେଉଛି…")}</p>}>
          <Routes>
            <Route path="/" element={<Overview />} />
            <Route path="/district/:slug" element={<DistrictPage />} />
            <Route path="/methodology" element={<Methodology />} />
            <Route path="/about" element={<About />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </main>
      <footer className="container">
        <div>
          <strong>DhanDrishti</strong> · {tr("Built by Yash Pandit", "ନିର୍ମାତା ଯଶ ପଣ୍ଡିତ")}
        </div>
        <div>DES / UPAg · NASA POWER · NOAA IBTrACS · geoBoundaries</div>
        <a href="https://github.com/YashPandit09/DhanDrishti">{tr("Source code ↗", "କୋଡ୍ ↗")}</a>
      </footer>
    </>
  );
}

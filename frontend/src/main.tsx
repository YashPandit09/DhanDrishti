import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import App from "./App";
import { applyTheme, storedTheme } from "./theme";
import "@fontsource-variable/source-sans-3";
import "@fontsource-variable/source-serif-4";
import "@fontsource-variable/noto-sans-oriya";
import "./styles.css";
import { currentLang } from "./i18n";

document.documentElement.lang = currentLang();
applyTheme(storedTheme() ?? "light");

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
);

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
// The portfolio's own typefaces, self-hosted (all SIL Open Font License 1.1), latin subsets only
import "@fontsource/bricolage-grotesque/latin-700.css";
import "@fontsource/instrument-serif/latin-400-italic.css";
import "@fontsource/instrument-sans/latin-400.css";
import "@fontsource/instrument-sans/latin-500.css";
import "@fontsource/instrument-sans/latin-600.css";
import "@fontsource/dm-mono/latin-400.css";
import "./styles/tokens.css";
import "./styles/global.css";
import "./styles/sections.css";
import { App } from "./App";

const root = document.getElementById("root");
if (!root) throw new Error("#root is missing from index.html");
createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

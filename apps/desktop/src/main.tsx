import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./tema/temel.css";
import { Logo } from "./ortak/Logo";
import { applyTheme, DEFAULT_THEME_CHOICE, resolveTheme } from "./tema/tema";

const systemPrefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
applyTheme(resolveTheme(DEFAULT_THEME_CHOICE, systemPrefersDark));

const root = document.getElementById("kok");
if (!root) {
  throw new Error("the page has no root element");
}
createRoot(root).render(
  <StrictMode>
    <Logo size={48} />
  </StrictMode>,
);

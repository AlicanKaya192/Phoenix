import type { Theme } from "../tema/tema";

/** What `MainActivity.kt` gives the page. */
interface SistemCubuklari {
  follow: (background: string, isLight: boolean) => void;
}

declare global {
  interface Window {
    PhoenixBars?: SistemCubuklari;
  }
}

/** The phone's clock and its buttons stand on the page's own colour, and can be read there. */
export function cubuklariUydur(tema: Theme): void {
  const zemin = getComputedStyle(document.documentElement).getPropertyValue("--bg").trim();
  window.PhoenixBars?.follow(zemin, tema === "acik");
}

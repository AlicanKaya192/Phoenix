import type { Theme } from "../tema/tema";

/** What `MainActivity.kt` gives the page. */
interface SistemCubuklari {
  follow: (top: string, bottom: string, isLight: boolean) => void;
}

declare global {
  interface Window {
    PhoenixBars?: SistemCubuklari;
  }
}

/** The phone's clock and its buttons stand on the colour of the page beside them, and can be read there. */
export function cubuklariUydur(tema: Theme): void {
  const renkler = getComputedStyle(document.documentElement);
  const [ust, alt] = ["--side", "--bg"].map((ad) => renkler.getPropertyValue(ad).trim());
  window.PhoenixBars?.follow(ust ?? "", alt ?? "", tema === "acik");
}

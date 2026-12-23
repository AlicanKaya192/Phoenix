import type { AppPage } from "../protokol/uretilen/AppPage";
import type { AppPart } from "../protokol/uretilen/AppPart";
import type { CerceveTemasi } from "./useCerceveTemasi";

/**
 * Comes before anything of the agent's. It can only take away from what the
 * frame's `sandbox` and the window's own policy, which the frame inherits,
 * leave. That one has no `style-src`, so in the packaged window the page's
 * style rules do nothing: what has to be readable there stands in attributes.
 */
const POLITIKA = "default-src 'none'; style-src 'unsafe-inline'; img-src data:";
const YAZI_TIPI = "Inter, Segoe UI, system-ui, sans-serif";
/** The size of small text, the window's 13 pixels, as the `font` element counts. */
const YAZI_BOYU = 2;
const AD = /^[a-z][a-z0-9:_-]*$/;
/** What the `text` attribute reads as the colour it says. */
const ONALTILIK = /^#[\da-f]{6}$/i;

const KACIS: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

function kacir(metin: string): string {
  return metin.replace(/[&<>"']/g, (isaret) => KACIS[isaret] ?? isaret);
}

function parcaMetni(parca: AppPart): string {
  if (parca.kind === "text") {
    return kacir(parca.text);
  }
  if (!AD.test(parca.tag)) {
    return "";
  }
  if (parca.kind === "close") {
    return `</${parca.tag}>`;
  }
  const oznitelikler = Object.entries(parca.attributes)
    .filter(([ad]) => AD.test(ad))
    .map(([ad, deger]) => ` ${ad}="${kacir(deger)}"`)
    .join("");
  return `<${parca.tag}${oznitelikler}>`;
}

/** The whole document of the frame an agent's page is shown in. */
export function cerceveBelgesi(sayfa: AppPage, { degerler, duzen }: CerceveTemasi): string {
  const degiskenler = Object.entries(degerler)
    .map(([ad, deger]) => `--phoenix-${ad}: ${deger};`)
    .join(" ");
  const yazi = degerler.fg && ONALTILIK.test(degerler.fg) ? ` text="${degerler.fg}"` : "";
  // The core leaves no `<` in the rules; with one they could end the element.
  const kurallar = sayfa.style.includes("<") ? "" : sayfa.style;
  return [
    `<!doctype html><html><head><meta http-equiv="Content-Security-Policy" content="${POLITIKA}">`,
    `<meta name="color-scheme" content="${duzen}">`,
    `<style>:root { ${degiskenler} } body { margin: 6px 12px; overflow-wrap: anywhere; }\n`,
    `${kurallar}</style></head><body leftmargin="12" topmargin="6"${yazi}>`,
    `<font face="${YAZI_TIPI}" size="${YAZI_BOYU}">`,
    sayfa.parts.map(parcaMetni).join(""),
    "</font></body></html>",
  ].join("");
}

import { useMemo, useSyncExternalStore } from "react";
import { watchTheme } from "../tema/tema";

/** The tokens a page may use, as `var(--phoenix-fg)`; the frame does not see the window's own. */
const BELIRTECLER = ["surface", "raised", "line", "fg", "muted", "accent", "ok", "warn", "err"];

export interface CerceveTemasi {
  /** By the token's name; one the stylesheet does not have is absent. */
  degerler: Record<string, string>;
  /** The same as the window's, or the browser puts a ground of its own under the page. */
  duzen: "dark" | "light";
}

/** One text, so that nothing is drawn again while the theme stays the same. */
function okunan(): string {
  const bicem = getComputedStyle(document.documentElement);
  const degerler = BELIRTECLER.map((ad) => [ad, bicem.getPropertyValue(`--${ad}`).trim()]).filter(
    ([, deger]) => deger !== "",
  );
  const duzen = bicem.getPropertyValue("color-scheme").trim() === "light" ? "light" : "dark";
  return JSON.stringify({ degerler: Object.fromEntries(degerler), duzen });
}

/** The theme's colours for a page in a frame, and again when the user changes it. */
export function useCerceveTemasi(): CerceveTemasi {
  const tema = useSyncExternalStore(watchTheme, okunan);
  return useMemo(() => JSON.parse(tema) as CerceveTemasi, [tema]);
}

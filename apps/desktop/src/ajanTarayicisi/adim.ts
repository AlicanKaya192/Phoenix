import type { JsonValue } from "../protokol/uretilen/serde_json/JsonValue";

/** Phoenix's own tool for the browser of the agents. */
export const TARAYICI_ARACI = "mcp__phoenix__use_browser";

const EYLEMLER = ["open", "look", "click", "write", "scroll", "close"] as const;
export type TarayiciEylemi = (typeof EYLEMLER)[number];

/** One call of the tool, as far as the window shows it. */
export interface TarayiciAdimi {
  eylem: TarayiciEylemi;
  /** The whole address that is to be opened. */
  adres: string | null;
  /** The site as Phoenix reads it, never as the agent says it. */
  site: string | null;
  metin: string | null;
  /** What the page itself calls the thing; `null` where it says nothing. */
  oge: string | null;
}

type Nesne = { [anahtar in string]?: JsonValue };

function nesne(deger: JsonValue | undefined): Nesne {
  return typeof deger === "object" && deger !== null && !Array.isArray(deger) ? deger : {};
}

function yazi(deger: JsonValue | undefined): string | null {
  return typeof deger === "string" && deger !== "" ? deger : null;
}

/** The call without what was to be written: a refused field may be one for a password. */
export function yazilaniCikar(arac: string, girdi: JsonValue): JsonValue {
  return arac === TARAYICI_ARACI ? { ...nesne(girdi), text: null } : girdi;
}

/** `null` for every other tool, and for a call that names no known action. */
export function tarayiciAdimi(arac: string, girdi: JsonValue): TarayiciAdimi | null {
  const alanlar = nesne(girdi);
  const eylem = EYLEMLER.find((ad) => ad === alanlar.action);
  if (arac !== TARAYICI_ARACI || eylem === undefined) {
    return null;
  }
  const gosterilen = nesne(alanlar.shown);
  return {
    eylem,
    adres: yazi(alanlar.url),
    site: yazi(gosterilen.site),
    metin: yazi(alanlar.text),
    oge: yazi(gosterilen.element),
  };
}

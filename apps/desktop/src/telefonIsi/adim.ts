import type { JsonValue } from "../protokol/uretilen/serde_json/JsonValue";

/** Phoenix's own tool for the user's phone. */
export const TELEFON_ARACI = "mcp__phoenix__use_phone";

const EYLEMLER = ["look", "open", "tap", "write", "scroll", "back", "home"] as const;
export type TelefonEylemi = (typeof EYLEMLER)[number];

/** One call of the tool, as far as the window shows it. */
export interface TelefonAdimi {
  eylem: TelefonEylemi;
  /** The app that is opened, or that the phone showed when the card was made. */
  uygulama: string | null;
  /** What the phone's screen calls the thing; `null` where it says nothing. */
  oge: string | null;
  metin: string | null;
}

type Nesne = { [anahtar in string]?: JsonValue };

function nesne(deger: JsonValue | undefined): Nesne {
  return typeof deger === "object" && deger !== null && !Array.isArray(deger) ? deger : {};
}

function yazi(deger: JsonValue | undefined): string | null {
  return typeof deger === "string" && deger !== "" ? deger : null;
}

/** `null` for every other tool, and for a call that names no known action. */
export function telefonAdimi(arac: string, girdi: JsonValue): TelefonAdimi | null {
  const alanlar = nesne(girdi);
  const eylem = EYLEMLER.find((ad) => ad === alanlar.action);
  if (arac !== TELEFON_ARACI || eylem === undefined) {
    return null;
  }
  const gosterilen = nesne(alanlar.shown);
  return {
    eylem,
    uygulama: yazi(alanlar.app) ?? yazi(gosterilen.app),
    oge: yazi(gosterilen.element),
    metin: yazi(alanlar.text),
  };
}

import type { JsonValue } from "../protokol/uretilen/serde_json/JsonValue";

/** Phoenix's own tool for the windows of other programs. */
export const BILGISAYAR_ARACI = "mcp__phoenix__use_computer";

const EYLEMLER = [
  "apps",
  "open",
  "look",
  "click",
  "drag",
  "type",
  "press",
  "scroll",
  "point",
] as const;
/** `guide` is `open` for an agent that wants only to look and point. */
export type BilgisayarEylemi = (typeof EYLEMLER)[number] | "guide";

/** One call of the tool, as far as the window shows it. */
export interface BilgisayarAdimi {
  eylem: BilgisayarEylemi;
  uygulama: string;
  /** What is typed, or the keys that are pressed. */
  metin: string | null;
  /** The program's file, as Phoenix found it. */
  program: string | null;
  /** What the program itself says stands there; `null` where it says nothing. */
  oge: string | null;
}

type Nesne = { [anahtar in string]?: JsonValue };

function nesne(deger: JsonValue | undefined): Nesne {
  return typeof deger === "object" && deger !== null && !Array.isArray(deger) ? deger : {};
}

function yazi(deger: JsonValue | undefined): string | null {
  return typeof deger === "string" && deger !== "" ? deger : null;
}

/** `null` for every other tool, and for a call that names no known action. */
export function bilgisayarAdimi(arac: string, girdi: JsonValue): BilgisayarAdimi | null {
  const alanlar = nesne(girdi);
  const eylem = EYLEMLER.find((ad) => ad === alanlar.action);
  if (arac !== BILGISAYAR_ARACI || eylem === undefined) {
    return null;
  }
  const gosterilen = nesne(alanlar.shown);
  return {
    eylem: eylem === "open" && alanlar.only_show === true ? "guide" : eylem,
    uygulama: yazi(alanlar.app) ?? "",
    metin: yazi(alanlar.text) ?? yazi(alanlar.keys),
    program: yazi(gosterilen.program),
    oge: yazi(gosterilen.element),
  };
}

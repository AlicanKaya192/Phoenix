import type { SesliDil } from "../sesliAyari";
import { de } from "./de";
import type { DilSozleri } from "./dilSozleri";
import { fr } from "./fr";
import { id } from "./id";
import { ja } from "./ja";
import { ko } from "./ko";
import { ptBR } from "./ptBR";
import { ru } from "./ru";
import { zh } from "./zh";

/** Turkish and English have more of their own, in the files beside this folder. */
export type EkDil = Exclude<SesliDil, "tr" | "en">;
export const EK_DILLER: Record<EkDil, DilSozleri> = { de, fr, id, ja, ko, "pt-BR": ptBR, ru, zh };

export const ekSozleri = (dil: SesliDil): DilSozleri | null =>
  dil === "tr" || dil === "en" ? null : EK_DILLER[dil];

let konusulan: SesliDil = "tr";

/**
 * From now on what is heard is in that language. The ear is set to one, so a word of another that
 * sounds the same is never taken for a wish.
 */
export function dildeKonus(dil: SesliDil): void {
  konusulan = dil;
}

/** `null` while Turkish or English is spoken; those two are understood side by side. */
export const ekDil = (): DilSozleri | null => ekSozleri(konusulan);

const ISARET = /[.,!?…:;"«»„“”‚‘()[\]。、！？，；：「」『』（）]/g;
/** Written without a space between the words. */
const BITISIK: ReadonlySet<SesliDil> = new Set<SesliDil>(["ja", "zh"]);

/**
 * What was said in small letters, without its signs and the words that only go along with it; those
 * are left where nothing else is said.
 */
export function sadeEk(metin: string, dil: SesliDil = konusulan): string {
  const bitisik = BITISIK.has(dil);
  const soz = metin
    .toLocaleLowerCase(dil)
    .replace(/’/g, "'")
    .replace(ISARET, " ")
    .replace(/\s+/g, bitisik ? "" : " ")
    .trim();
  const yaninda = ekSozleri(dil)?.yaninda.source;
  if (!yaninda) {
    return soz;
  }
  const [bas, son] = bitisik ? ["", ""] : ["(?: |$)", "(?:^| )"];
  const kenar = new RegExp(`^(?:${yaninda})${bas}|${son}(?:${yaninda})$`, "u");
  let kalan = soz;
  for (let once = ""; once !== kalan; ) {
    once = kalan;
    kalan = kalan.replace(kenar, "").trim();
  }
  return kalan === "" ? soz : kalan;
}

/** So few words without a wish of their own are only of use to whoever is at work. */
export const kisaMi = (sadeSoz: string): boolean =>
  BITISIK.has(konusulan) ? sadeSoz.length <= 6 : sadeSoz.split(" ").length <= 2;

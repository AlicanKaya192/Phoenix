import type { Dil } from "../dil/dil";

export interface Yazili {
  metin: string;
  /** Where the next words go. */
  imlec: number;
}

/** They are written without a space between two sentences. */
const BOSLUKSUZ: ReadonlySet<Dil> = new Set(["ja", "zh"]);
const ACILIR = /[\s([{“‘«„]$/;
const KAPANIR = /^[\s.,;:!?…)\]}”’»]/;

/** Puts what was said where the cursor stands, a space apart from what is there. */
export function soyleneniEkle({ metin, imlec }: Yazili, soz: string, dil: Dil): Yazili {
  const once = metin.slice(0, imlec);
  const sonra = metin.slice(imlec);
  const bosluk = BOSLUKSUZ.has(dil) ? "" : " ";
  const bas = once === "" || ACILIR.test(once) || KAPANIR.test(soz) ? "" : bosluk;
  const son = sonra === "" || KAPANIR.test(sonra) ? "" : bosluk;
  const eklenmis = once + bas + soz;
  return { metin: eklenmis + son + sonra, imlec: eklenmis.length };
}

import { yollariKisalt } from "../dosyalar/dosyaYolu";

const KOD_CITI = /^\s*(```|~~~)/;
const SONU = "[.!?…][\"')\\]*_]*";
/** Written short: the point ends no sentence. `reading.rs` says them whole. */
const KISALTMA =
  "(?:[Dd]r|[Pp]rof|[Dd]oç|[Aa]v|[Ss]n|[Öö]rn|[Bb]kz|vb|vs|[Mm]rs?|etc|[Ee]\\.g|[Ii]\\.e)";
/**
 * Not after "Dr.", nor after "3." where it goes on with a small letter: that is "the third". As
 * long as nothing follows a number, nobody can tell.
 */
const BITIRMEZ = `(?<!(?:^|[\\s("'])${KISALTMA}\\.)(?!(?<=\\d\\.)\\s+(?:\\p{Ll}|$))`;
/** In Japanese and Chinese no space follows. */
const BITISIK_SONU = "[。！？][」』”’）]*";
/** The end of a sentence or of a line, with the space after it. */
const CUMLE_SONU = new RegExp(`${SONU}${BITIRMEZ}\\s+|${BITISIK_SONU}\\s*|\\n+`, "gu");
const CUMLE_ARASI = new RegExp(
  `(?<=${SONU})${BITIRMEZ}\\s+|(?<=${BITISIK_SONU})(?![」』”’）])|\\n+`,
  "u",
);

/**
 * What can be said by now of an answer that still grows, after its first `soylenen` letters: whole
 * sentences only, and code never in halves; all of it once it is whole.
 */
export function soylenecek(
  yanit: string,
  soylenen: number,
  butun: boolean,
): { metin: string; sonra: number } {
  const kalan = yanit.slice(soylenen);
  if (butun) {
    return { metin: yollariKisalt(kalan.trim()), sonra: yanit.length };
  }
  let son = 0;
  for (const { 0: bitis, index } of kalan.matchAll(CUMLE_SONU)) {
    const yer = index + bitis.length;
    if (!kodIcinde(kalan.slice(0, yer))) {
      son = yer;
    }
  }
  return { metin: yollariKisalt(kalan.slice(0, son).trim()), sonra: soylenen + son };
}

/**
 * The first sentence of what an agent says, with the space after it; `null` while it is not whole,
 * or is none anybody would want to hear.
 */
export function ilkCumle(yanit: string, butun: boolean): string | null {
  const ilk = [...yanit.matchAll(CUMLE_SONU)][0];
  const metin = ilk ? yanit.slice(0, ilk.index + ilk[0].length) : butun ? yanit : "";
  return metin.trim() === "" || KOD_CITI.test(metin) ? null : metin;
}

/** Where the first words of a sentence end and it begins to go into detail; no number is one. */
const AYRINTI = /[:;]\s(?=[^\d]*$)/;

/**
 * What is said of work that is done: that it is, or what is still asked. Whoever wanted it sees
 * the rest, and reads in the chat what the agent has to say of it.
 */
export function isSonu(metin: string): string {
  const cumleler = metin.trim().split(CUMLE_ARASI);
  const son = cumleler.at(-1) ?? "";
  if (son.endsWith("?")) {
    return son;
  }
  const [ilk = "", ...ayrinti] = (cumleler[0] ?? "").split(AYRINTI);
  return ayrinti.length > 0 ? `${ilk}.` : ilk;
}

/** Whether a block of code is open at the end; what was said before never ends inside one. */
function kodIcinde(metin: string): boolean {
  return metin.split("\n").filter((satir) => KOD_CITI.test(satir)).length % 2 === 1;
}

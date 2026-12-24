import type { AskedQuestion } from "../protokol/uretilen/AskedQuestion";

/** How the agent's tool reads several choices in one answer. */
const AYIRAC = ", ";
/** Longer than this, it is no "the second one" but a sentence with a number in it. */
const EN_COK_SOZ = 3;

/** The words for the first choice, the second and so on, in the languages the ear understands. */
const SIRALAR: readonly RegExp[] = [
  /^(1|bir|birinci|birincisi|ilk|ilki|one|first)$/,
  /^(2|iki|ikinci|ikincisi|two|second)$/,
  /^(3|üç|üçüncü|üçüncüsü|three|third)$/,
  /^(4|dört|dördüncü|dördüncüsü|four|fourth)$/,
];

const sozler = (metin: string): string[] =>
  metin
    .toLocaleLowerCase("tr")
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);

/** What the choice is called for short: "Hayır" of "Hayır, kaydetme (önerilen)". */
const kisasi = (etiket: string): string[] => sozler(etiket.split(/[,(:;–—]/)[0] ?? etiket);

const icindeMi = (soylenen: readonly string[], aranan: readonly string[]): boolean =>
  aranan.length > 0 &&
  soylenen.some((_, yer) => aranan.every((soz, sira) => soylenen[yer + sira] === soz));

/**
 * The answer to an agent's question from what the user said: the choice they named, by its name
 * or its place, or their own words, which the agent takes as well.
 */
export function soylenenCevap(
  { options, multi_select }: Pick<AskedQuestion, "options" | "multi_select">,
  metin: string,
): string {
  const soylenen = sozler(metin);
  const adiyla = options.filter(({ label }) => icindeMi(soylenen, kisasi(label)));
  if (adiyla.length === 1 || (multi_select && adiyla.length > 1)) {
    return adiyla.map(({ label }) => label).join(AYIRAC);
  }
  if (adiyla.length === 0 && soylenen.length <= EN_COK_SOZ) {
    const sira = SIRALAR.findIndex((biri) => soylenen.some((soz) => biri.test(soz)));
    const secenek = options[sira];
    if (secenek) {
      return secenek.label;
    }
  }
  return metin.trim();
}

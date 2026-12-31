import type { AnaDil, SesliDil } from "./sesliAyari";

const SAYILAR: Record<AnaDil, { birler: string[]; onlar: string[]; ara: string }> = {
  tr: {
    birler: ["sıfır", "bir", "iki", "üç", "dört", "beş", "altı", "yedi", "sekiz", "dokuz"],
    onlar: [
      "",
      "on",
      "yirmi",
      "otuz",
      "kırk",
      "elli",
      "altmış",
      "yetmiş",
      "seksen",
      "doksan",
      "yüz",
    ],
    ara: " ",
  },
  en: {
    birler: [
      ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"],
      ["eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen"],
      ["eighteen", "nineteen"],
    ].flat(),
    onlar: [
      ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"],
      ["a hundred"],
    ].flat(),
    ara: "-",
  },
};

/** A number up to a hundred in words: the voice swallows some that are written in digits. */
export function sayi(kac: number, dil: AnaDil): string {
  const { birler, onlar, ara } = SAYILAR[dil];
  const biri = birler[kac];
  if (biri !== undefined) {
    return biri;
  }
  const on = onlar[Math.floor(kac / 10)] ?? "";
  return kac % 10 === 0 ? on : `${on}${ara}${birler[kac % 10]}`;
}

/** A model's name as it is said: "Opus 5.6" is swallowed where it is written in digits. */
export function adiSesli(ad: string, dil: SesliDil): string {
  if (dil !== "tr" && dil !== "en") {
    return ad.replace(/-/g, " ");
  }
  return ad
    .replace(/-/g, " ")
    .replace(/(?<=\d)\.(?=\d)/g, dil === "tr" ? " nokta " : " point ")
    .replace(/\d{1,2}(?!\d)/g, (kac) => sayi(Number(kac), dil));
}

/** Each number in words, in both languages; the longest first, for "twenty" begins "twenty-four". */
const YAZILANLAR: readonly [RegExp, string][] = (["tr", "en"] as const)
  .flatMap((dil) => Array.from({ length: 101 }, (_, kac) => [sayi(kac, dil), kac] as const))
  .sort(([bir], [iki]) => iki.length - bir.length)
  .map(([yazi, kac]) => [
    new RegExp(`(?<=^| )${yazi.replace("-", "[- ]")}(?:[yn]?[ae])?(?= |$)`, "g"),
    String(kac),
  ]);

/** The same words with every number in digits. */
export function rakamla(soz: string): string {
  return YAZILANLAR.reduce((yeni, [yazi, kac]) => yeni.replace(yazi, kac), soz);
}

/** Whether that one word is a number, in digits or in letters. */
export function sayiMi(kelime: string): boolean {
  return /^%?\d+%?$/.test(rakamla(kelime));
}

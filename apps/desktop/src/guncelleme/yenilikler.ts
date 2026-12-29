import { DILLER, type Dil } from "../dil/dil";

const EN_COK = 8;
const EN_UZUN = 240;

/**
 * What is new in a version, in the user's language or else in English. A release carries one list
 * for each language as JSON; anything else is shown line by line.
 */
export function yenilikler(notlar: string | null, dil: Dil): string[] {
  if (!notlar) {
    return [];
  }
  const satirlar = dildekiler(notlar, dil) ?? notlar.split("\n");
  return satirlar
    .map((satir) => satir.replace(/^[\s*#-]+/, "").trim())
    .filter((satir) => satir !== "")
    .slice(0, EN_COK)
    .map((satir) => (satir.length > EN_UZUN ? `${satir.slice(0, EN_UZUN - 1)}…` : satir));
}

function dildekiler(notlar: string, dil: Dil): string[] | null {
  try {
    const okunan: unknown = JSON.parse(notlar);
    if (typeof okunan !== "object" || okunan === null) {
      return null;
    }
    const listeler = okunan as Partial<Record<string, unknown>>;
    for (const aday of [dil, "en", ...DILLER]) {
      const liste = listeler[aday];
      if (Array.isArray(liste)) {
        return liste.filter((satir) => typeof satir === "string");
      }
    }
    return [];
  } catch {
    return null;
  }
}

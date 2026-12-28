import type { JsonValue } from "../protokol/uretilen/serde_json/JsonValue";

/** One line of what an agent writes; `-` is what it takes out. */
export interface YazilanSatir {
  isaret: "+" | "-" | " ";
  metin: string;
}

type Nesne = { [anahtar in string]?: JsonValue };

const nesne = (deger: JsonValue | undefined): Nesne =>
  typeof deger === "object" && deger !== null && !Array.isArray(deger) ? deger : {};
const yazi = (deger: JsonValue | undefined): string | null =>
  typeof deger === "string" ? deger : null;
const liste = (deger: JsonValue | undefined): readonly JsonValue[] =>
  Array.isArray(deger) ? deger : [];

const satirla = (metin: string | null, isaret: YazilanSatir["isaret"]): YazilanSatir[] =>
  metin === null || metin === ""
    ? []
    : metin
        .replace(/\r?\n$/, "")
        .split(/\r?\n/)
        .map((satir) => ({ isaret, metin: satir }));

const degisen = (eski: JsonValue | undefined, yeni: JsonValue | undefined): YazilanSatir[] => [
  ...satirla(yazi(eski), "-"),
  ...satirla(yazi(yeni), "+"),
];

/** Without the lines that only tell where in the file it is. */
const farktan = (fark: string): YazilanSatir[] =>
  fark
    .replace(/\r?\n$/, "")
    .split(/\r?\n/)
    .filter((satir) => !/^(@@|---|\+\+\+|\\ )/.test(satir))
    .map((satir) => {
      const ilk = satir[0];
      return ilk === "+" || ilk === "-"
        ? { isaret: ilk, metin: satir.slice(1) }
        : { isaret: " ", metin: satir.replace(/^ /, "") };
    });

/** What a call writes, by file; empty for a call that writes none. */
export function yazdiklari(girdi: JsonValue): { dosya: string; satirlar: YazilanSatir[] }[] {
  const alanlar = nesne(girdi);
  // Codex names all the files of a change at once, each with its difference.
  const degisiklikler = liste(alanlar.changes).map(nesne);
  if (degisiklikler.length > 0) {
    return degisiklikler.flatMap(({ path, diff, kind }) => {
      const metin = yazi(diff) ?? "";
      const tur = yazi(kind) ?? yazi(nesne(kind).type);
      const dosya = yazi(path);
      return dosya
        ? [{ dosya, satirlar: tur === "add" ? satirla(metin, "+") : farktan(metin) }]
        : [];
    });
  }
  const dosya = yazi(alanlar.file_path) ?? yazi(alanlar.notebook_path);
  if (dosya === null) {
    return [];
  }
  const satirlar =
    alanlar.content !== undefined
      ? satirla(yazi(alanlar.content), "+")
      : alanlar.new_source !== undefined
        ? satirla(yazi(alanlar.new_source), "+")
        : alanlar.edits !== undefined
          ? liste(alanlar.edits)
              .map(nesne)
              .flatMap(({ old_string, new_string }) => degisen(old_string, new_string))
          : alanlar.new_string !== undefined
            ? degisen(alanlar.old_string, alanlar.new_string)
            : [];
  return satirlar.length > 0 ? [{ dosya, satirlar }] : [];
}

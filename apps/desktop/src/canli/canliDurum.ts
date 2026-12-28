import type { Event } from "../protokol/uretilen/Event";
import type { JsonValue } from "../protokol/uretilen/serde_json/JsonValue";
import { aracHedefi, goreliYol, komutMu } from "../sohbet/arac";

/** One line of what an agent writes; `-` is what it takes out. */
export interface CanliSatir {
  isaret: "+" | "-" | " ";
  metin: string;
}

export interface YazilanDosya {
  kimlik: string;
  dosya: string;
  satirlar: readonly CanliSatir[];
  /** It is on the disk; until then the agent waits, for the user or for the disk. */
  biter: boolean;
  hata: boolean;
}

export interface CalisanKomut {
  kimlik: string;
  komut: string;
  /** What it is for, in the agent's own words. */
  ne: string | null;
  /** `null` until it is through. */
  cikti: string | null;
  hata: boolean;
}

/** More of them nobody looks back at here; the chat has them all. */
const EN_COK = 20;

type Nesne = { [anahtar in string]?: JsonValue };

const nesne = (deger: JsonValue | undefined): Nesne =>
  typeof deger === "object" && deger !== null && !Array.isArray(deger) ? deger : {};
const yazi = (deger: JsonValue | undefined): string | null =>
  typeof deger === "string" ? deger : null;
const liste = (deger: JsonValue | undefined): readonly JsonValue[] =>
  Array.isArray(deger) ? deger : [];

const satirla = (metin: string | null, isaret: CanliSatir["isaret"]): CanliSatir[] =>
  metin === null || metin === ""
    ? []
    : metin
        .replace(/\r?\n$/, "")
        .split(/\r?\n/)
        .map((satir) => ({ isaret, metin: satir }));

const degisen = (eski: JsonValue | undefined, yeni: JsonValue | undefined): CanliSatir[] => [
  ...satirla(yazi(eski), "-"),
  ...satirla(yazi(yeni), "+"),
];

/** Without the lines that only tell where in the file it is. */
const farktan = (fark: string): CanliSatir[] =>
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
export function yazdiklari(girdi: JsonValue): { dosya: string; satirlar: CanliSatir[] }[] {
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

type AracSonu = Extract<Event, { type: "tool_finished" }>;

const sonlari = (olaylar: readonly Event[]): ReadonlyMap<string, AracSonu> =>
  new Map(
    olaylar.flatMap((olay) =>
      olay.type === "tool_finished" ? [[olay.tool_use_id, olay] as const] : [],
    ),
  );

/** What the agent wrote into files, the newest last. */
export function yazilanDosyalar(olaylar: readonly Event[], klasor: string | null): YazilanDosya[] {
  const sonlar = sonlari(olaylar);
  return olaylar
    .flatMap((olay) =>
      olay.type === "tool_started" || olay.type === "tool_typing"
        ? yazdiklari(olay.input).map(({ dosya, satirlar }) => ({
            kimlik: `${olay.tool_use_id} ${dosya}`,
            dosya: goreliYol(dosya, klasor),
            satirlar,
            biter: sonlar.has(olay.tool_use_id),
            hata: sonlar.get(olay.tool_use_id)?.is_error ?? false,
          }))
        : [],
    )
    .slice(-EN_COK);
}

/** The commands it ran and what they said, the newest last. */
export function calisanKomutlar(olaylar: readonly Event[]): CalisanKomut[] {
  const sonlar = sonlari(olaylar);
  return olaylar
    .flatMap((olay) => {
      if (olay.type !== "tool_started" || !komutMu(olay.tool)) {
        return [];
      }
      const son = sonlar.get(olay.tool_use_id);
      return [
        {
          kimlik: olay.tool_use_id,
          komut: aracHedefi(olay.tool, olay.input),
          ne: yazi(nesne(olay.input).description),
          cikti: son?.output ?? null,
          hata: son?.is_error ?? false,
        },
      ];
    })
    .slice(-EN_COK);
}

export interface Olcum {
  ad: string;
  degerler: readonly number[];
}

/** Such as "loss: 0.31", "val_accuracy=0.92" or "mAP50 0.61", as trainings print them. */
const OLCUM =
  /\b((?:train|val|valid|test|eval)?[_ -]?(?:loss|acc(?:uracy)?|f1|auc|rmse|mae|map\d*|precision|recall|perplexity))\s*[:=]?\s+?(-?\d+(?:\.\d+)?(?:e-?\d+)?)(%?)/gi;
/** Fewer make no line to look at. */
const EN_AZ_OLCUM = 3;
const EN_COK_OLCUM = 4;

/** The numbers a training prints again and again, each as one line over its course. */
export function olcumler(cikti: string): Olcum[] {
  const bulunan = new Map<string, number[]>();
  for (const [, ad = "", deger = ""] of cikti.replace(/[:=]/g, ": ").matchAll(OLCUM)) {
    const anahtar = ad.trim().toLowerCase().replace(/[ -]/g, "_").replace(/^_/, "");
    bulunan.set(anahtar, [...(bulunan.get(anahtar) ?? []), Number(deger)]);
  }
  return [...bulunan]
    .filter(([, degerler]) => degerler.length >= EN_AZ_OLCUM)
    .slice(0, EN_COK_OLCUM)
    .map(([ad, degerler]) => ({ ad, degerler }));
}

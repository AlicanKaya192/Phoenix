import type { VaultNoteEntry } from "../../protokol/uretilen/VaultNoteEntry";
import { notAdi } from "../agac";

/** A group of notes that lie in one folder. */
export interface Kume {
  /** The folder; `""` is the vault's own, `null` stands for the small ones together. */
  klasor: string | null;
  notlar: number[];
  /** How many of them changed in the last seven days. */
  hafta: number;
}

/** What the map draws: the notes by their place in the lists. */
export interface HaritaVerisi {
  yollar: string[];
  adlar: string[];
  /** The place of the note's group in `kumeler`. */
  kume: number[];
  /** Whole days since the note changed. */
  gun: number[];
  /** 1 for a note changed today, falling towards 0 with its age. */
  isi: number[];
  /** The notes each note is linked with, in either direction. */
  baglar: number[][];
  bagSayisi: number;
  /** The most links of one note, at least 1 and no more than counts for its size. */
  enCokBag: number;
  /** From this many links on a note stands out. */
  esik: number;
  kumeler: Kume[];
}

/** The design has twelve tones; a group beyond them would share one. */
export const EN_COK_KUME = 12;
const GUN_MS = 86_400_000;
const HAFTA_GUN = 7;
/** After this many days a note glows a third as much. */
const SOGUMA_GUN = 18;
const SAYILAN_BAG = 30;
const EN_AZ_ESIK = 4;
/** This share of the notes, the best linked, stands out. */
const ONE_CIKAN = 0.03;

/** The folder that groups a note, `derinlik` folders deep. */
function grubu(yol: string, derinlik: number): string {
  return yol.split("/").slice(0, -1).slice(0, derinlik).join("/");
}

/**
 * The folder depth that tells the notes apart: the first at which they lie
 * in more than one folder.
 */
function ayiranDerinlik(yollar: readonly string[]): number {
  const enDerin = Math.max(0, ...yollar.map((yol) => yol.split("/").length - 1));
  for (let derinlik = 1; derinlik < enDerin; derinlik++) {
    if (new Set(yollar.map((yol) => grubu(yol, derinlik))).size > 1) {
      return derinlik;
    }
  }
  return Math.max(1, enDerin);
}

export function haritaVerisi(notlar: readonly VaultNoteEntry[], simdi: Date): HaritaVerisi {
  const yollar = notlar.map((not) => not.path);
  const siralar = new Map(yollar.map((yol, sira) => [yol, sira]));
  const baglar: Set<number>[] = notlar.map(() => new Set());
  notlar.forEach((not, bu) => {
    for (const yol of not.links) {
      const oteki = siralar.get(yol);
      if (oteki !== undefined && oteki !== bu) {
        baglar[bu]?.add(oteki);
        baglar[oteki]?.add(bu);
      }
    }
  });
  const dereceler = baglar.map((bag) => bag.size);
  const gun = notlar.map((not) =>
    Math.max(0, Math.floor((simdi.getTime() - not.modified_at_ms) / GUN_MS)),
  );
  const kumeler = kumele(yollar, dereceler, gun);
  const kume: number[] = [];
  kumeler.forEach((bu, sira) => {
    for (const not of bu.notlar) {
      kume[not] = sira;
    }
  });
  const siraliDereceler = [...dereceler].sort((a, b) => b - a);
  return {
    yollar,
    adlar: yollar.map(notAdi),
    kume,
    gun,
    isi: gun.map((gecen) => Math.exp(-gecen / SOGUMA_GUN)),
    baglar: baglar.map((bag) => [...bag]),
    bagSayisi: dereceler.reduce((toplam, derece) => toplam + derece, 0) / 2,
    enCokBag: Math.min(SAYILAN_BAG, Math.max(1, siraliDereceler[0] ?? 1)),
    esik: Math.max(EN_AZ_ESIK, siraliDereceler[Math.floor(yollar.length * ONE_CIKAN)] ?? 0),
    kumeler,
  };
}

/** The groups; the best linked comes first, as it stands in the middle, then the largest. */
function kumele(
  yollar: readonly string[],
  dereceler: readonly number[],
  gun: readonly number[],
): Kume[] {
  if (yollar.length === 0) {
    return [];
  }
  const derinlik = ayiranDerinlik(yollar);
  const gruplar = new Map<string, number[]>();
  yollar.forEach((yol, sira) => {
    const grup = grubu(yol, derinlik);
    gruplar.set(grup, [...(gruplar.get(grup) ?? []), sira]);
  });
  const buyukten = [...gruplar].sort(([a, x], [b, y]) => y.length - x.length || (a < b ? -1 : 1));
  const sigan: { klasor: string | null; notlar: number[] }[] = buyukten
    .slice(0, buyukten.length > EN_COK_KUME ? EN_COK_KUME - 1 : EN_COK_KUME)
    .map(([klasor, notlar]) => ({ klasor, notlar }));
  const kalan = buyukten.slice(sigan.length).flatMap(([, notlar]) => notlar);
  if (kalan.length > 0) {
    sigan.push({ klasor: null, notlar: kalan });
  }
  const bagi = ({ notlar }: { notlar: number[] }) =>
    notlar.reduce((toplam, not) => toplam + (dereceler[not] ?? 0), 0);
  const orta = sigan.reduce((en, aday) => (bagi(aday) > bagi(en) ? aday : en));
  return [orta, ...sigan.filter((aday) => aday !== orta)].map((grup) => ({
    ...grup,
    hafta: grup.notlar.filter((not) => (gun[not] ?? 0) <= HAFTA_GUN).length,
  }));
}

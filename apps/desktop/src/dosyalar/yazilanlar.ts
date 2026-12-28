import { yazdiklari } from "../canli/canliDurum";
import type { Parca } from "../durum/sohbet";
import { dosyaYolu } from "./dosyaYolu";

export interface Yazilan {
  yol: string;
  /** Only changed; `false` for one that was written whole. */
  degisti: boolean;
}

const DEGISTIRENLER = new Set(["Edit", "MultiEdit", "NotebookEdit"]);

const ayni = (yol: string): string => yol.replace(/\\/g, "/").toLowerCase();

/**
 * The files the agent wrote for this answer, each once, without those its words name already:
 * there the user can press them.
 */
export function yazilanlar(parcalar: readonly Parca[], klasor: string | null): Yazilan[] {
  const hepsi = new Map<string, Yazilan>();
  for (const parca of parcalar) {
    if (parca.tur !== "araclar") {
      continue;
    }
    for (const { ad, girdi, bitti, hatali, yarida, izinsiz } of parca.araclar) {
      if (!bitti || hatali || yarida || izinsiz) {
        continue;
      }
      for (const { dosya, satirlar } of yazdiklari(girdi)) {
        const yol = dosyaYolu(encodeURIComponent(dosya), klasor);
        if (yol !== null && !hepsi.has(ayni(yol))) {
          hepsi.set(ayni(yol), {
            yol,
            degisti: DEGISTIRENLER.has(ad) || satirlar.some(({ isaret }) => isaret !== "+"),
          });
        }
      }
    }
  }
  const soz = ayni(
    parcalar.flatMap((parca) => (parca.tur === "metin" ? [parca.metin] : [])).join("\n"),
  );
  return [...hepsi].filter(([yol]) => !soz.includes(yol)).map(([, yazilan]) => yazilan);
}

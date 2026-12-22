import { klasorAdi, projeAnahtari, projeKlasoru } from "../../ortak/projeKlasoru";
import type { OdaAjani } from "../odaDurumu";

/** The agents that work in one project, its worktrees included. */
export interface HaritaProjesi {
  anahtar: string;
  ad: string;
  ajanlar: OdaAjani[];
}

const SAAT_MS = 3_600_000;

export function projelereAyir(ajanlar: readonly OdaAjani[]): HaritaProjesi[] {
  const projeler = new Map<string, HaritaProjesi>();
  for (const ajan of ajanlar) {
    const anahtar = projeAnahtari(ajan.klasor);
    const proje = projeler.get(anahtar);
    if (proje) {
      proje.ajanlar.push(ajan);
    } else {
      projeler.set(anahtar, { anahtar, ad: klasorAdi(projeKlasoru(ajan.klasor)), ajanlar: [ajan] });
    }
  }
  return [...projeler.values()];
}

/** For each project, its share of events in each slot of the last hour, old to new. */
export function yogunluklar(
  projeAnlari: readonly (readonly number[])[],
  simdiMs: number,
  dilimSayisi: number,
): number[][] {
  const sayilar = projeAnlari.map((anlar) => {
    const dilimler = new Array<number>(dilimSayisi).fill(0);
    for (const an of anlar) {
      const gecen = (an - (simdiMs - SAAT_MS)) / SAAT_MS;
      if (gecen >= 0) {
        // The core's clock may be a moment ahead of the window's.
        const sira = Math.min(dilimSayisi - 1, Math.floor(gecen * dilimSayisi));
        dilimler[sira] = (dilimler[sira] ?? 0) + 1;
      }
    }
    return dilimler;
  });
  const enCok = Math.max(1, ...sayilar.flat());
  return sayilar.map((dilimler) => dilimler.map((sayi) => sayi / enCok));
}

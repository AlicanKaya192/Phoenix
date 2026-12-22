import type { ReactNode } from "react";
import type { AjanHali, OdaAjani } from "../odaDurumu";
import { ajanAdi } from "../parcalar";
import type { HaritaMetinleri } from "./metinler/tr";

/** The states worth counting, the most pressing first. */
const SAYILAN_HALLER: readonly AjanHali[] = ["izin", "calisiyor", "sessiz", "sirada", "askida"];
/** A project's line beside the wheel holds two counts. */
const OZET_UZUNLUGU = 2;

export function halSayisi(ajanlar: readonly OdaAjani[], hal: AjanHali): number {
  return ajanlar.filter((ajan) => ajan.durum === hal).length;
}

/** The agent's program and model, as in "Codex · gpt-5-codex". */
export function kunye(ajan: OdaAjani): string {
  return [ajanAdi(ajan.ajan, null), ajan.model].filter(Boolean).join(" · ");
}

export interface HalOzeti {
  hal: AjanHali | null;
  metin: string;
}

/** What a project's agents are doing, in one short line. */
export function projeOzeti(ajanlar: readonly OdaAjani[], m: HaritaMetinleri): HalOzeti[] {
  const YAZILIS: Record<AjanHali, (sayi: number) => string> = {
    izin: m.onaySayisi,
    calisiyor: m.calisanSayisi,
    sessiz: m.sessizSayisi,
    sirada: m.siradaSayisi,
    askida: m.askidaSayisi,
    bosta: () => m.hepsiBosta,
  };
  const sayilanlar = SAYILAN_HALLER.flatMap((hal) => {
    const sayi = halSayisi(ajanlar, hal);
    return sayi > 0 ? [{ hal, metin: YAZILIS[hal](sayi) }] : [];
  });
  return sayilanlar.length > 0
    ? sayilanlar.slice(0, OZET_UZUNLUGU)
    : [{ hal: null, metin: m.hepsiBosta }];
}

/** A sentence with its numbers in bold, wherever a language puts them. */
export function kalinSayi(metin: string): ReactNode {
  return metin.split(/(\d+)/).map((parca, sira) =>
    // The odd parts are the numbers the split kept.
    // biome-ignore lint/suspicious/noArrayIndexKey: the parts never move
    sira % 2 === 1 ? <b key={sira}>{parca}</b> : parca,
  );
}

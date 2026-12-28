import { useCallback, useState } from "react";
import type { Dil } from "../dil/dil";
import { anlikEmir, type HemenIstek, SAYFA_ISTEKLERI, saatYazisi } from "../sesli/anlikEmir";
import { anlikYazisi } from "../sesli/anlikSonuc";
import type { SesliKabuk } from "../sesli/kabuk";
import { ceviriler as sesliCevirileri } from "../sesli/metinler";
import type { EkMetinleri } from "./metinler/tr";
import type { Yapilacaklar } from "./yapilacaklar";

/** Those a click does; written or said, there are many more. */
export const HAZIR_KOMUTLAR = [
  { ad: "goruntu", simge: "kare", istek: { do: "screenshot" } },
  { ad: "masaustu", simge: "monitor", istek: { do: "show_desktop" } },
  { ad: "indirilenler", simge: "folder", istek: { do: "folder", which: "downloads" } },
  { ad: "belgeler", simge: "folder", istek: { do: "folder", which: "documents" } },
  { ad: "sessiz", simge: "sessiz", istek: { do: "mute" } },
  { ad: "duraklat", simge: "yarida", istek: { do: "pause" } },
  { ad: "kilitle", simge: "lock", istek: { do: "lock" } },
] as const satisfies readonly { ad: string; simge: string; istek: HemenIstek }[];

/** Such as "süt al ekle" after the name of the list. */
const LISTEYE: readonly RegExp[] = [
  /^(?:yapılacaklara|yapılacaklar listesine|listeme|listeye) (.+?) (?:ekle|yaz)[.!]?$/iu,
  /^(?:add|put) (.+?) (?:to|on) (?:my |the )?(?:to-?do )?list[.!]?$/iu,
];

export function listeyeYazilan(metin: string): string | null {
  return LISTEYE.map((biri) => biri.exec(metin.trim())?.[1]).find(Boolean) ?? null;
}

interface HazirSecenekleri {
  hemenYap: SesliKabuk["hemenYap"] | undefined;
  yapilacaklar: Yapilacaklar | null;
  dil: Dil;
  m: EkMetinleri;
  simdi: () => number;
}

/** What Phoenix does itself for whoever writes on the island: no agent is asked. */
export function useHazirKomutlar({ hemenYap, yapilacaklar, dil, m, simdi }: HazirSecenekleri) {
  const [yapilan, setYapilan] = useState<string | null>(null);
  const yap = async (istek: HemenIstek): Promise<string | null> => {
    try {
      const sonuc = await hemenYap?.(istek);
      return sonuc ? anlikYazisi(istek, sonuc, sesliCevirileri[dil].anlik) : null;
    } catch (hata) {
      console.error("phoenix: the island could not do it itself", hata);
      return null;
    }
  };
  /** What is to be done for these words, and tells what came of it; `null` leaves them to an agent. */
  const anla = (metin: string): (() => Promise<string | null>) | null => {
    const satir = yapilacaklar && listeyeYazilan(metin);
    if (satir) {
      return async () => (yapilacaklar.ekle(satir) ? m.eklendi(satir) : m.listeDolu);
    }
    const emir = anlikEmir(metin);
    if (emir?.tur === "saat" || emir?.tur === "tarih") {
      return async () => saatYazisi(emir.tur, new Date(simdi()), dil);
    }
    // Whoever writes here has the island in front, not the page they mean.
    return hemenYap && emir?.tur === "kabuk" && !SAYFA_ISTEKLERI.has(emir.istek.do)
      ? () => yap(emir.istek)
      : null;
  };
  return {
    var: hemenYap !== undefined,
    yapilan,
    temizle: useCallback(() => setYapilan(null), []),
    /** See `AdaSorEkleri`. */
    anla: (metin: string): (() => Promise<boolean>) | null => {
      const isi = anla(metin);
      return (
        isi &&
        (async () => {
          const yazi = await isi();
          setYapilan(yazi);
          return yazi !== null;
        })
      );
    },
    yap: async (istek: HemenIstek): Promise<boolean> => {
      const yazi = await yap(istek);
      setYapilan(yazi ?? m.olmadi);
      return yazi !== null;
    },
  };
}

export type HazirKomutlar = ReturnType<typeof useHazirKomutlar>;

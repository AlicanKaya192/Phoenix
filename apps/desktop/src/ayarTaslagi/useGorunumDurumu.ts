import { useContext } from "react";
import { CamBaglami } from "../cam/CamSaglayici";
import { GorunumBaglami } from "../gorunum/GorunumSaglayici";
import type { KodYazisi, Yogunluk } from "../gorunum/gorunumAyari";
import type { LookChoice } from "../protokol/uretilen/LookChoice";
import type { LookDensity } from "../protokol/uretilen/LookDensity";
import type { LookFont } from "../protokol/uretilen/LookFont";
import type { LookSetting } from "../protokol/uretilen/LookSetting";
import type { LookTheme } from "../protokol/uretilen/LookTheme";
import type { ThemeChoice } from "../tema/tema";

// The core's names for the values the window keeps under its own.
export const TEMALAR: Record<LookTheme, ThemeChoice> = {
  phoenix: "phoenix",
  dark: "koyu",
  light: "acik",
  system: "sistem",
};
export const YOGUNLUK_ADLARI: Record<LookDensity, Yogunluk> = {
  airy: "ferah",
  balanced: "dengeli",
  compact: "siki",
};
export const KOD_YAZISI_ADLARI: Record<LookFont, KodYazisi> = {
  jetbrains_mono: "jetbrains",
  system: "sistem",
};

function cekirdekAdi<A extends string, P>(adlar: Record<A, P>, pencerede: P): A {
  const bulunan = (Object.keys(adlar) as A[]).find((ad) => adlar[ad] === pencerede);
  if (bulunan === undefined) {
    throw new Error(`the core has no name for ${pencerede}`);
  }
  return bulunan;
}

/** Each setting a draft can change, as it is now; `null` where nothing applies it. */
export type SimdikiGorunum = {
  [A in LookSetting]: Extract<LookChoice, { setting: A }> | null;
};

interface GorunumDurumu {
  simdi: SimdikiGorunum;
  /** Sets each by the way the settings page sets it. */
  uygula: (secimler: readonly LookChoice[]) => void;
}

/** The look a draft is held against, and how a saved one is applied. */
export function useGorunumDurumu(
  tema: ThemeChoice,
  temaSec: (secim: ThemeChoice) => void,
): GorunumDurumu {
  const gorunum = useContext(GorunumBaglami);
  const cam = useContext(CamBaglami);
  const ayar = gorunum?.ayar;

  const sec = (secim: LookChoice) => {
    switch (secim.setting) {
      case "theme":
        return temaSec(TEMALAR[secim.value]);
      case "text_size":
        return gorunum?.onDegistir({ yaziBoyutu: secim.value });
      case "density":
        return gorunum?.onDegistir({ yogunluk: YOGUNLUK_ADLARI[secim.value] });
      case "code_font":
        return gorunum?.onDegistir({ kodYazisi: KOD_YAZISI_ADLARI[secim.value] });
      case "smooth_transitions":
        return gorunum?.onDegistir({ akici: secim.value });
      case "ember_glow":
        return gorunum?.onDegistir({ kor: secim.value });
      case "reduced_motion":
        return gorunum?.onAzHareket(secim.value);
      case "glass":
        return cam?.onDegistir({ acik: secim.value });
    }
  };

  return {
    simdi: {
      theme: { setting: "theme", value: cekirdekAdi(TEMALAR, tema) },
      text_size: ayar ? { setting: "text_size", value: ayar.yaziBoyutu } : null,
      density: ayar
        ? { setting: "density", value: cekirdekAdi(YOGUNLUK_ADLARI, ayar.yogunluk) }
        : null,
      code_font: ayar
        ? { setting: "code_font", value: cekirdekAdi(KOD_YAZISI_ADLARI, ayar.kodYazisi) }
        : null,
      smooth_transitions: ayar ? { setting: "smooth_transitions", value: ayar.akici } : null,
      ember_glow: ayar ? { setting: "ember_glow", value: ayar.kor } : null,
      reduced_motion: gorunum ? { setting: "reduced_motion", value: gorunum.azHareket } : null,
      glass: cam ? { setting: "glass", value: cam.ayar.acik } : null,
    },
    uygula: (secimler) => secimler.forEach(sec),
  };
}

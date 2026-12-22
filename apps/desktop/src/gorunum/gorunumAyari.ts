export const YOGUNLUKLAR = ["ferah", "dengeli", "siki"] as const;
export type Yogunluk = (typeof YOGUNLUKLAR)[number];

/** The font Phoenix brings, or whatever the computer uses for code. */
export const KOD_YAZILARI = ["jetbrains", "sistem"] as const;
export type KodYazisi = (typeof KOD_YAZILARI)[number];

/** What the user chose for the look of the window, besides the theme and the glass. */
export interface GorunumAyari {
  /** In percent of the design's size. */
  yaziBoyutu: number;
  yogunluk: Yogunluk;
  kodYazisi: KodYazisi;
  /** Panels and cards open with a spring. */
  akici: boolean;
  /** The Phoenix theme's thin light and warm glow. */
  kor: boolean;
  /** `null` follows the system. */
  azHareket: boolean | null;
}

export const EN_AZ_YAZI = 80;
export const EN_COK_YAZI = 130;
export const YAZI_ADIMI = 5;

export const VARSAYILAN_GORUNUM: GorunumAyari = {
  yaziBoyutu: 100,
  yogunluk: "dengeli",
  kodYazisi: "jetbrains",
  akici: true,
  kor: true,
  azHareket: null,
};

const KAYIT_ANAHTARI = "phoenix.gorunum";

function yaziBoyutuMu(deger: unknown): deger is number {
  return (
    typeof deger === "number" &&
    deger >= EN_AZ_YAZI &&
    deger <= EN_COK_YAZI &&
    deger % YAZI_ADIMI === 0
  );
}

function mantiksal<T>(deger: unknown, yoksa: T): boolean | T {
  return typeof deger === "boolean" ? deger : yoksa;
}

/** The saved choice; a part that is missing or makes no sense is the default. */
export function kayitliGorunum(depo: Pick<Storage, "getItem"> = localStorage): GorunumAyari {
  const v = VARSAYILAN_GORUNUM;
  try {
    const kayit: Partial<Record<keyof GorunumAyari, unknown>> | null = JSON.parse(
      depo.getItem(KAYIT_ANAHTARI) ?? "null",
    );
    return {
      yaziBoyutu: yaziBoyutuMu(kayit?.yaziBoyutu) ? kayit.yaziBoyutu : v.yaziBoyutu,
      yogunluk: YOGUNLUKLAR.find((ad) => ad === kayit?.yogunluk) ?? v.yogunluk,
      kodYazisi: KOD_YAZILARI.find((ad) => ad === kayit?.kodYazisi) ?? v.kodYazisi,
      akici: mantiksal(kayit?.akici, v.akici),
      kor: mantiksal(kayit?.kor, v.kor),
      azHareket: mantiksal(kayit?.azHareket, v.azHareket),
    };
  } catch {
    // Storage can be turned off or hold something else; the window then looks as designed.
    return v;
  }
}

/** Keeps the choice for the next start; losing it only costs the choice. */
export function gorunumuKaydet(
  ayar: GorunumAyari,
  depo: Pick<Storage, "setItem"> = localStorage,
): void {
  try {
    depo.setItem(KAYIT_ANAHTARI, JSON.stringify(ayar));
  } catch {
    // Without storage the choice lasts until the window closes.
  }
}

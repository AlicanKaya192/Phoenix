import { AJAN_ADLARI } from "../ortak/ajanlar";
import type { AjaninModeli } from "../sorulanModel/AjanModelSecimi";

export const ADA_ZAMANLARI = ["olay", "calisirken", "her"] as const;
export type AdaZamani = (typeof ADA_ZAMANLARI)[number];

/** The main screen, or the one the pointer is on. */
export const ADA_EKRANLARI = ["ana", "fare"] as const;
export type AdaEkrani = (typeof ADA_EKRANLARI)[number];

export const KARAKTER_HALLERI = ["kapali", "sakin", "canli"] as const;
export type KarakterHali = (typeof KARAKTER_HALLERI)[number];

/** The keys that call the island to ask on it. */
export const SOR_TUSLARI = ["kapali", "ctrl_shift", "alt", "ctrl_alt"] as const;
export type SorTusu = (typeof SOR_TUSLARI)[number];

/** What the user chose for the island (v3b.py `island_page`). */
export interface AdaAyari {
  goster: boolean;
  /** Only for what needs the user or has just happened, while an agent works, or always. */
  neZaman: AdaZamani;
  ekran: AdaEkrani;
  /** Resting the pointer on it opens it. */
  uzerineGelinceAc: boolean;
  /** A permission can be given on the island, by holding its button. */
  onay: boolean;
  /** Screen sharing and recordings do not see it. */
  paylasimdaGizle: boolean;
  /** The command itself is shown; otherwise only who asks and for what kind of thing. */
  komut: boolean;
  tamEkrandaGizle: boolean;
  karakter: KarakterHali;
  sor: SorTusu;
  /** Whom a new chat of it begins with; without one, whom the user picked last. */
  baslangic: AjaninModeli;
}

export const VARSAYILAN_ADA: AdaAyari = {
  goster: true,
  neZaman: "calisirken",
  ekran: "ana",
  uzerineGelinceAc: true,
  onay: true,
  paylasimdaGizle: true,
  komut: true,
  tamEkrandaGizle: true,
  karakter: "sakin",
  sor: "ctrl_shift",
  baslangic: {},
};

export const ADA_KAYDI = "phoenix.ada";

function baslangici(ham: unknown): AjaninModeli {
  const { runs_on, effort } = (ham ?? {}) as Partial<Record<keyof AjaninModeli, unknown>>;
  const { agent, model } = (runs_on ?? {}) as Partial<Record<"agent" | "model", unknown>>;
  if (
    typeof agent !== "string" ||
    !Object.hasOwn(AJAN_ADLARI, agent) ||
    typeof model !== "string"
  ) {
    return {};
  }
  return {
    runs_on: { agent, model } as AjaninModeli["runs_on"],
    ...(typeof effort === "string" && { effort }),
  };
}

type Ham = Partial<Record<keyof AdaAyari, unknown>> | null;

/** The saved choice; a part that is missing or makes no sense is the default. */
export function kayitliAda(depo: Pick<Storage, "getItem"> = localStorage): AdaAyari {
  const v = VARSAYILAN_ADA;
  try {
    const ham: Ham = JSON.parse(depo.getItem(ADA_KAYDI) ?? "null");
    const mantiksal = (ad: keyof AdaAyari, yoksa: boolean) => {
      const deger = ham?.[ad];
      return typeof deger === "boolean" ? deger : yoksa;
    };
    return {
      goster: mantiksal("goster", v.goster),
      neZaman: ADA_ZAMANLARI.find((ad) => ad === ham?.neZaman) ?? v.neZaman,
      ekran: ADA_EKRANLARI.find((ad) => ad === ham?.ekran) ?? v.ekran,
      uzerineGelinceAc: mantiksal("uzerineGelinceAc", v.uzerineGelinceAc),
      onay: mantiksal("onay", v.onay),
      paylasimdaGizle: mantiksal("paylasimdaGizle", v.paylasimdaGizle),
      komut: mantiksal("komut", v.komut),
      tamEkrandaGizle: mantiksal("tamEkrandaGizle", v.tamEkrandaGizle),
      karakter: KARAKTER_HALLERI.find((ad) => ad === ham?.karakter) ?? v.karakter,
      sor: SOR_TUSLARI.find((ad) => ad === ham?.sor) ?? v.sor,
      baslangic: baslangici(ham?.baslangic),
    };
  } catch {
    // Storage can be turned off or hold something else.
    return v;
  }
}

/** Keeps the choice; the island's own window reads it from there too. */
export function adayiKaydet(ayar: AdaAyari, depo: Pick<Storage, "setItem"> = localStorage): void {
  try {
    depo.setItem(ADA_KAYDI, JSON.stringify(ayar));
  } catch {
    // Without storage the choice lasts until the window closes.
  }
}

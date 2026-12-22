/** What can make a sound, in the order the settings list it. */
export const SES_OLAYLARI = ["onay", "bitti", "hata", "mesaj"] as const;
export type SesOlayi = (typeof SES_OLAYLARI)[number];

/** The sounds Phoenix makes itself. */
export const HAZIR_SESLER = ["kisa-can", "yumusak", "iki-vurus"] as const;
export type HazirSes = (typeof HAZIR_SESLER)[number];

/** `ozel` is the user's own file; without one it cannot be chosen. */
export type SesSecimi = HazirSes | "yok" | "ozel";

/** What the user chose for the notification sounds (v5c.py `sesler`). */
export interface SesAyari {
  acik: boolean;
  olaylar: Record<SesOlayi, SesSecimi>;
  /** The user's own sound is chosen; the shell knows where it is. */
  dosyadan: boolean;
  /** In percent. */
  duzey: number;
}

export const EN_COK_DUZEY = 100;

export const VARSAYILAN_SESLER: SesAyari = {
  acik: false,
  olaylar: { onay: "kisa-can", hata: "iki-vurus", bitti: "yumusak", mesaj: "yok" },
  dosyadan: false,
  duzey: 60,
};

/** What is played for an event whose own file cannot be. */
export function yedekSes(olay: SesOlayi): HazirSes {
  const varsayilan = VARSAYILAN_SESLER.olaylar[olay];
  return HAZIR_SESLER.find((ses) => ses === varsayilan) ?? "kisa-can";
}

const KAYIT_ANAHTARI = "phoenix.sesler";
const SECIMLER: readonly SesSecimi[] = [...HAZIR_SESLER, "yok", "ozel"];

type Ham = Partial<Record<keyof SesAyari, unknown>> | null;

/** The saved choice; a part that is missing or makes no sense is the default. */
export function kayitliSesler(depo: Pick<Storage, "getItem"> = localStorage): SesAyari {
  const v = VARSAYILAN_SESLER;
  try {
    const ham: Ham = JSON.parse(depo.getItem(KAYIT_ANAHTARI) ?? "null");
    const dosyadan = ham?.dosyadan === true;
    const olaylar = (ham?.olaylar ?? {}) as Partial<Record<SesOlayi, unknown>>;
    const secim = (olay: SesOlayi): SesSecimi => {
      const kayitli = SECIMLER.find((aday) => aday === olaylar[olay]);
      return !kayitli || (kayitli === "ozel" && !dosyadan) ? v.olaylar[olay] : kayitli;
    };
    const duzey = ham?.duzey;
    return {
      acik: ham?.acik === true,
      olaylar: {
        onay: secim("onay"),
        hata: secim("hata"),
        bitti: secim("bitti"),
        mesaj: secim("mesaj"),
      },
      dosyadan,
      duzey:
        typeof duzey === "number" && Number.isInteger(duzey) && duzey >= 0 && duzey <= EN_COK_DUZEY
          ? duzey
          : v.duzey,
    };
  } catch {
    // Storage can be turned off or hold something else.
    return v;
  }
}

export function sesleriKaydet(ayar: SesAyari, depo: Pick<Storage, "setItem"> = localStorage): void {
  try {
    depo.setItem(KAYIT_ANAHTARI, JSON.stringify(ayar));
  } catch {
    // Without storage the choice lasts until the window closes.
  }
}

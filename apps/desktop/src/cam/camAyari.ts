import type { CamYeri } from "./okunurluk";
import { MANZARALAR, type Manzara } from "./palet";

/** What the user chose for the glass. */
export interface CamAyari {
  acik: boolean;
  /** The ready-made background; also what is shown when the user's own picture cannot be. */
  manzara: Manzara;
  /** The user's own picture is chosen; the shell knows where it is. */
  dosyadan: boolean;
  /**
   * The cover the user asked for, in percent; `null` until they touch it. It is
   * kept as asked even where the picture needs more, so it comes back with the
   * next picture or theme that allows it.
   */
  ortu: number | null;
  /** In pixels; `null` takes the picture's own. */
  bulaniklik: number | null;
  yer: CamYeri;
}

export const VARSAYILAN_CAM: CamAyari = {
  acik: false,
  manzara: "kor-vadisi",
  dosyadan: false,
  ortu: null,
  bulaniklik: null,
  yer: "hepsi",
};

export const EN_COK_ORTU = 100;
export const EN_COK_BULANIKLIK = 40;

const KAYIT_ANAHTARI = "phoenix.cam";

function sinirda(deger: unknown, enCok: number): number | null {
  return typeof deger === "number" && Number.isInteger(deger) && deger >= 0 && deger <= enCok
    ? deger
    : null;
}

/** The saved choice; a part that is missing or makes no sense is the default. */
export function kayitliCamAyari(depo: Pick<Storage, "getItem"> = localStorage): CamAyari {
  try {
    const kayit: Partial<Record<keyof CamAyari, unknown>> | null = JSON.parse(
      depo.getItem(KAYIT_ANAHTARI) ?? "null",
    );
    return {
      acik: kayit?.acik === true,
      manzara: MANZARALAR.find((ad) => ad === kayit?.manzara) ?? VARSAYILAN_CAM.manzara,
      dosyadan: kayit?.dosyadan === true,
      ortu: sinirda(kayit?.ortu, EN_COK_ORTU),
      bulaniklik: sinirda(kayit?.bulaniklik, EN_COK_BULANIKLIK),
      yer: kayit?.yer === "kenar" ? "kenar" : "hepsi",
    };
  } catch {
    // Storage can be turned off or hold something else; the window then stays opaque.
    return VARSAYILAN_CAM;
  }
}

export function camAyariniKaydet(
  ayar: CamAyari,
  depo: Pick<Storage, "setItem"> = localStorage,
): void {
  try {
    depo.setItem(KAYIT_ANAHTARI, JSON.stringify(ayar));
  } catch {
    // Without storage the choice lasts until the window closes.
  }
}

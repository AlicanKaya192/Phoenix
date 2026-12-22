import { piksellerinUclari, type Uclar } from "./okunurluk";

/** A picture ready to be shown: a still, already opaque, and how dark and light it gets. */
export interface CozulenGorsel {
  tuval: HTMLCanvasElement;
  uclar: Uclar;
}

/** The picture opens, but holding it would take too much memory. */
export class CokBuyukGorsel extends Error {}

/** Past this a small file can still unpack into gigabytes. */
const EN_COK_PIKSEL = 64_000_000;
/** The longer side of what is kept; as wide as a 4K screen. */
const EN_UZUN_KENAR = 3840;

async function resmiYukle(adres: string): Promise<HTMLImageElement> {
  const resim = new Image();
  await new Promise((tamam, hata) => {
    resim.onload = tamam;
    resim.onerror = () => hata(new Error("the file is not a picture the browser can open"));
    resim.src = adres;
  });
  return resim;
}

/**
 * Draws the file once and measures what was drawn. Only that drawing is ever
 * shown, so an animated file stands still and what is measured is what is seen.
 */
export async function gorseliCoz(dosya: Blob): Promise<CozulenGorsel> {
  const adres = URL.createObjectURL(dosya);
  try {
    const resim = await resmiYukle(adres);
    const { naturalWidth: en, naturalHeight: boy } = resim;
    if (en * boy > EN_COK_PIKSEL) {
      throw new CokBuyukGorsel(`${en}×${boy}`);
    }
    const oran = Math.min(1, EN_UZUN_KENAR / Math.max(en, boy));
    const tuval = document.createElement("canvas");
    tuval.width = Math.max(1, Math.round(en * oran));
    tuval.height = Math.max(1, Math.round(boy * oran));
    // Without alpha the canvas is black, so see-through parts are measured as they look.
    const kalem = tuval.getContext("2d", { alpha: false, willReadFrequently: true });
    if (!kalem) {
      throw new Error("the browser gives no drawing surface");
    }
    kalem.imageSmoothingQuality = "high";
    kalem.drawImage(resim, 0, 0, tuval.width, tuval.height);
    const { data } = kalem.getImageData(0, 0, tuval.width, tuval.height);
    return { tuval, uclar: piksellerinUclari(data) };
  } finally {
    URL.revokeObjectURL(adres);
  }
}

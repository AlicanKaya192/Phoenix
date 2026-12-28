import { type Kutu, kesisir } from "./etiket";

/* Names on the flat canvas: where there is room for one, and how it is broken. */

/** Finds quickly whether a box is free, by the squares of the page it lies in. */
export class KutuIzgarasi {
  static readonly #KARE = 60;
  readonly #kareler = new Map<string, Kutu[]>();

  constructor(dolu: readonly Kutu[]) {
    for (const kutu of dolu) {
      this.#yaz(kutu);
    }
  }

  /** Takes the place and says so, unless something is there. */
  koy(kutu: Kutu): boolean {
    const bos = this.#anahtarlar(kutu).every(
      (anahtar) => !this.#kareler.get(anahtar)?.some((oteki) => kesisir(kutu, oteki)),
    );
    if (bos) {
      this.#yaz(kutu);
    }
    return bos;
  }

  #yaz(kutu: Kutu): void {
    for (const anahtar of this.#anahtarlar(kutu)) {
      this.#kareler.set(anahtar, [...(this.#kareler.get(anahtar) ?? []), kutu]);
    }
  }

  #anahtarlar({ x, y, w, h }: Kutu): string[] {
    const kare = (deger: number) => Math.floor(deger / KutuIzgarasi.#KARE);
    const anahtarlar: string[] = [];
    for (let i = kare(x - w / 2); i <= kare(x + w / 2); i++) {
      for (let j = kare(y - h / 2); j <= kare(y + h / 2); j++) {
        anahtarlar.push(`${i} ${j}`);
      }
    }
    return anahtarlar;
  }
}

/** The words of a name in lines no wider than `enCok`; what does not fit is left out. */
export function satirlaraBol(
  ctx: CanvasRenderingContext2D,
  metin: string,
  enCok: number,
  enCokSatir: number,
): string[] {
  const sigar = (satir: string) => ctx.measureText(satir).width <= enCok;
  const satirlar: string[] = [];
  let kalan = metin;
  while (satirlar.length < enCokSatir - 1 && !sigar(kalan)) {
    const kelimeler = kalan.split(" ");
    let sayi = kelimeler.length - 1;
    while (sayi > 0 && !sigar(kelimeler.slice(0, sayi).join(" "))) {
      sayi -= 1;
    }
    if (sayi === 0) {
      break;
    }
    satirlar.push(kelimeler.slice(0, sayi).join(" "));
    kalan = kelimeler.slice(sayi).join(" ");
  }
  return [...satirlar, kisalt(ctx, kalan, enCok)];
}

/** Cut so that it is no wider than `enCok`. */
export function kisalt(ctx: CanvasRenderingContext2D, metin: string, enCok: number): string {
  if (ctx.measureText(metin).width <= enCok) {
    return metin;
  }
  let uzunluk = metin.length - 1;
  while (uzunluk > 3 && ctx.measureText(`${metin.slice(0, uzunluk)}…`).width > enCok) {
    uzunluk -= 1;
  }
  return `${metin.slice(0, uzunluk)}…`;
}

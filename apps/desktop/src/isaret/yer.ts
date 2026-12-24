/*
 * Where a mark and its words stand, so that neither covers what is shown nor leaves the screen.
 * The distances and the choice of side come from Opensky's `app/overlay.js` and `app/label.js`
 * (MIT, Copyright (c) 2026 Saad Kamal and Opensky contributors; see THIRD_PARTY_NOTICES.md).
 */

export interface Boyut {
  width: number;
  height: number;
}

export interface Alan extends Boyut {
  left: number;
  top: number;
}

/** The frame stands this far around what it shows, and this far inside the screen. */
const CERCEVE_PAYI = 10;
const CERCEVE_KENARI = 4;
const YAZI_KENARI = 8;
/** From a frame to its words. */
const YAZI_ARASI = 12;
/** From a single point to its words, with the pointer between them. */
const NOKTA_ARASI = 38;

const icinde = (deger: number, uzunluk: number, sinir: number) =>
  Math.max(YAZI_KENARI, Math.min(deger, sinir - uzunluk - YAZI_KENARI));

/** Whether one place is shown rather than an area. */
export function noktaMi({ width, height }: Boyut): boolean {
  return width === 0 || height === 0;
}

/** The frame around an area; it stays on the screen though the area may reach over its edge. */
export function cerceve({ left, top, width, height }: Alan, ekran: Boyut): Alan {
  const sol = Math.max(CERCEVE_KENARI, left - CERCEVE_PAYI);
  const ust = Math.max(CERCEVE_KENARI, top - CERCEVE_PAYI);
  const sag = Math.min(ekran.width - CERCEVE_KENARI, left + width + CERCEVE_PAYI);
  const alt = Math.min(ekran.height - CERCEVE_KENARI, top + height + CERCEVE_PAYI);
  return {
    left: sol,
    top: ust,
    width: Math.max(0, sag - sol),
    height: Math.max(0, alt - ust),
  };
}

/** Whether the words of a single point stand below it: above it there is no room. */
export function altindaMi(hedef: Alan, yazi: Boyut, ekran: Boyut): boolean {
  return hedef.top < yazi.height + NOKTA_ARASI + YAZI_KENARI && hedef.top < ekran.height / 2;
}

/** The words: above a point, under a frame, or on the other side where they do not fit. */
export function yaziYeri(hedef: Alan, yazi: Boyut, ekran: Boyut): Pick<Alan, "left" | "top"> {
  if (noktaMi(hedef)) {
    const top = altindaMi(hedef, yazi, ekran)
      ? hedef.top + NOKTA_ARASI
      : hedef.top - NOKTA_ARASI - yazi.height;
    return {
      left: icinde(hedef.left - yazi.width / 2, yazi.width, ekran.width),
      top: icinde(top, yazi.height, ekran.height),
    };
  }
  const kutu = cerceve(hedef, ekran);
  const alti = kutu.top + kutu.height + YAZI_ARASI;
  const top =
    alti + yazi.height <= ekran.height - YAZI_KENARI ? alti : kutu.top - YAZI_ARASI - yazi.height;
  return {
    left: icinde(kutu.left + (kutu.width - yazi.width) / 2, yazi.width, ekran.width),
    top: icinde(top, yazi.height, ekran.height),
  };
}

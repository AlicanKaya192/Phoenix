/*
 * How the ring's world is seen: y points up, the camera circles the middle and
 * looks down on it. Nothing here knows the page.
 */

export type Uclu = readonly [x: number, y: number, z: number];

export type Gorunum = "kume" | "halka" | "duzlem";
export const GORUNUMLER: readonly Gorunum[] = ["kume", "halka", "duzlem"];

/** How the ring is seen before the user turns it. */
export const BAKIS = {
  egim: 0.66,
  /** How far the user may turn it to either side; it fits the scene all the way. */
  aralik: 0.4,
  /** What the names around the picture need on each side, in pixels. */
  dolgu: { sol: 78, sag: 78, ust: 96, alt: 44 },
};
export const EGIM_SINIRI = [0.36, 1.12] as const;
const EN_KUCUK_ALAN = 80;

/** A picture to fit: the points at its edge, how far the camera is, and the height it looks at. */
export interface Cerceve {
  sinir: readonly Uclu[];
  uzaklik: number;
  bakisY: number;
}

export interface KameraDurumu {
  donus: number;
  egim: number;
  uzaklik: number;
  bakisY: number;
  /** Pixels per unit at distance 1, and where the middle of the picture goes. */
  odak: number;
  kaymaX: number;
  kaymaY: number;
}

interface Eksenler {
  goz: Uclu;
  sag: Uclu;
  yukari: Uclu;
  ileri: Uclu;
}

const nokta = (a: Uclu, b: Uclu) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

function eksenler(donus: number, egim: number, uzaklik: number, bakisY: number): Eksenler {
  const [ce, se, cd, sd] = [Math.cos(egim), Math.sin(egim), Math.cos(donus), Math.sin(donus)];
  return {
    goz: [uzaklik * ce * sd, bakisY + uzaklik * se, uzaklik * ce * cd],
    sag: [cd, 0, -sd],
    yukari: [-sd * se, ce, -cd * se],
    ileri: [-ce * sd, -se, -ce * cd],
  };
}

/** The camera for the ring, close enough to fill the page without cutting an edge when turned. */
export function sigdir(
  cerceve: Cerceve,
  donus: number,
  egim: number,
  w: number,
  h: number,
): KameraDurumu {
  let [solUc, sagUc, altUc, ustUc] = [Infinity, -Infinity, Infinity, -Infinity];
  for (let adim = 0; adim < 9; adim++) {
    const e = eksenler(BAKIS.aralik * (adim / 4 - 1), egim, cerceve.uzaklik, cerceve.bakisY);
    for (const p of cerceve.sinir) {
      const d: Uclu = [p[0] - e.goz[0], p[1] - e.goz[1], p[2] - e.goz[2]];
      const derinlik = nokta(e.ileri, d);
      const x = nokta(e.sag, d) / derinlik;
      const y = nokta(e.yukari, d) / derinlik;
      solUc = Math.min(solUc, x);
      sagUc = Math.max(sagUc, x);
      altUc = Math.min(altUc, y);
      ustUc = Math.max(ustUc, y);
    }
  }
  const { sol, sag, ust, alt } = BAKIS.dolgu;
  const aw = Math.max(EN_KUCUK_ALAN, w - sol - sag);
  const ah = Math.max(EN_KUCUK_ALAN, h - ust - alt);
  const odak = Math.min(aw / (sagUc - solUc), ah / (ustUc - altUc));
  return {
    donus,
    egim,
    uzaklik: cerceve.uzaklik,
    bakisY: cerceve.bakisY,
    odak,
    kaymaX: sol + aw / 2 - w / 2 - (odak * (sagUc + solUc)) / 2,
    kaymaY: ust + ah / 2 - h / 2 + (odak * (ustUc + altUc)) / 2,
  };
}

/** Where a point of the world is on the page, how far away, and how large a unit is there. */
export interface Izdusum {
  x: number;
  y: number;
  derinlik: number;
  olcek: number;
}

/** A camera ready to draw with: its matrix is what the graphics card gets. */
export class Kamera {
  /** Column by column. */
  readonly matris: Float32Array;
  /** Where the viewer is. */
  readonly goz: Uclu;
  readonly uzaklik: number;
  readonly #w: number;
  readonly #h: number;
  readonly #odak: number;

  constructor(durum: KameraDurumu, w: number, h: number, yakinlik = 1, kayma = { x: 0, y: 0 }) {
    const e = eksenler(durum.donus, durum.egim, durum.uzaklik, durum.bakisY);
    const odak = yakinlik * durum.odak;
    const [ax, ay] = [(2 * odak) / w, (2 * odak) / h];
    const px = (2 * (durum.kaymaX * yakinlik + kayma.x)) / w;
    const py = (-2 * (durum.kaymaY * yakinlik + kayma.y)) / h;
    const [yakin, uzak] = [durum.uzaklik * 0.05, durum.uzaklik * 4];
    const za = (uzak + yakin) / (uzak - yakin);
    const m = new Float32Array(16);
    for (const i of [0, 1, 2] as const) {
      m[i * 4] = ax * e.sag[i] + px * e.ileri[i];
      m[i * 4 + 1] = ay * e.yukari[i] + py * e.ileri[i];
      m[i * 4 + 2] = za * e.ileri[i];
      m[i * 4 + 3] = e.ileri[i];
    }
    const ileri = nokta(e.ileri, e.goz);
    m[12] = -(ax * nokta(e.sag, e.goz) + px * ileri);
    m[13] = -(ay * nokta(e.yukari, e.goz) + py * ileri);
    m[14] = -za * ileri - (2 * uzak * yakin) / (uzak - yakin);
    m[15] = -ileri;
    this.matris = m;
    this.uzaklik = durum.uzaklik;
    this.goz = e.goz;
    this.#w = w;
    this.#h = h;
    this.#odak = odak;
  }

  gor(x: number, y: number, z: number): Izdusum {
    const satir = (i: number) => {
      const m = this.matris;
      return (m[i] ?? 0) * x + (m[i + 4] ?? 0) * y + (m[i + 8] ?? 0) * z + (m[i + 12] ?? 0);
    };
    const derinlik = satir(3);
    return {
      x: ((satir(0) / derinlik) * 0.5 + 0.5) * this.#w,
      y: (0.5 - (satir(1) / derinlik) * 0.5) * this.#h,
      derinlik,
      olcek: this.#odak / derinlik,
    };
  }
}

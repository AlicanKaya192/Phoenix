import { TAU } from "../../oda/harita/geometri";
import { klasoru } from "../agac";
import type { HaritaVerisi } from "./veri";

/*
 * The folders as balloons: each lies in the one it is in, and holds its notes as
 * dots. The unit is the room of one note, and y grows downwards as on the page;
 * the same notes always give the same picture.
 */

export interface Balon {
  /** The folder; `null` stands for the small ones together. */
  yol: string | null;
  /** The place of its group in the map's groups. */
  kume: number;
  /** 0 for a group's own balloon. */
  derinlik: number;
  /** The notes in it and in the folders below. */
  sayi: number;
  x: number;
  y: number;
  r: number;
}

export interface Paket {
  /** A folder comes before those in it. */
  balonlar: Balon[];
  /** x and y of each note, one after the other. */
  yerler: Float32Array;
  /** The middle of the notes it lies among, x and y of each note. */
  merkezler: Float32Array;
}

export interface Daire {
  x: number;
  y: number;
  r: number;
}

/** The dots lie as the seeds of a sunflower do; at this step they do not touch. */
const TOHUM_ADIMI = 0.62;
const ALTIN_ACI = Math.PI * (3 - Math.sqrt(5));
/** From the outermost dot to the balloon's edge, and between two balloons. */
const KENAR = 0.75;
const ARALIK = 0.7;
const YON_SAYISI = 72;
/** The page is wider than high, and so is the picture. */
const YATIKLIK = 1.7;

/** How large a note's dot is, by its links. */
export function noktaBoyu(veri: HaritaVerisi, not: number): number {
  const bag = Math.min(1, (veri.baglar[not]?.length ?? 0) / veri.enCokBag);
  return 0.18 + 0.24 * Math.sqrt(bag);
}

/**
 * Puts circles beside each other without touching, the largest in the middle.
 * Each goes as near to it as it can along one of the directions around it.
 */
export function yanYana(yaricaplar: readonly number[], yatiklik = 1): Daire[] {
  const konan: Daire[] = [];
  const sonuc: Daire[] = yaricaplar.map((r) => ({ x: 0, y: 0, r }));
  const buyukten = [...sonuc].sort((a, b) => b.r - a.r);
  for (const daire of buyukten) {
    let enIyi = konan.length === 0 ? 0 : Number.POSITIVE_INFINITY;
    for (let yon = 0; yon < YON_SAYISI && konan.length > 0; yon++) {
      const aci = (yon / YON_SAYISI) * TAU;
      const [dx, dy] = [Math.cos(aci), Math.sin(aci)];
      const uzak = ilkBosluk(konan, dx, dy, daire.r + ARALIK);
      const deger = Math.hypot((dx * uzak) / yatiklik, dy * uzak);
      if (deger < enIyi - 1e-9) {
        [enIyi, daire.x, daire.y] = [deger, dx * uzak, dy * uzak];
      }
    }
    konan.push(daire);
  }
  return sonuc;
}

/** How far from the middle a circle that needs `pay` around it first finds room that way. */
function ilkBosluk(konan: readonly Daire[], dx: number, dy: number, pay: number): number {
  const dolu = konan
    .flatMap(({ x, y, r }) => {
      const orta = dx * x + dy * y;
      const kalan = (r + pay) ** 2 - (x * x + y * y - orta * orta);
      return kalan > 0 ? [[orta - Math.sqrt(kalan), orta + Math.sqrt(kalan)] as const] : [];
    })
    .sort(([a], [b]) => a - b);
  let uzak = 0;
  for (const [bas, son] of dolu) {
    if (bas > uzak) {
      break;
    }
    uzak = Math.max(uzak, son);
  }
  return uzak;
}

/** A circle around all of them, a little larger than the smallest there is. */
export function cevreleyen(daireler: readonly Daire[]): Daire {
  const enUzak = (x: number, y: number) =>
    daireler.reduce(
      (en, daire) => {
        const uzak = Math.hypot(daire.x - x, daire.y - y) + daire.r;
        return uzak > en.uzak ? { uzak, daire } : en;
      },
      { uzak: 0, daire: null as Daire | null },
    );
  const ilk = daireler[0];
  let [x, y] = [ilk?.x ?? 0, ilk?.y ?? 0];
  for (let adim = 1; adim <= 120; adim++) {
    const { daire } = enUzak(x, y);
    if (daire) {
      x += (daire.x - x) / (adim + 1);
      y += (daire.y - y) / (adim + 1);
    }
  }
  return { x, y, r: enUzak(x, y).uzak };
}

interface Klasor {
  yol: string | null;
  altlar: Map<string, Klasor>;
  notlar: number[];
}

/** What one folder looks like around its own middle. */
interface Icerik {
  r: number;
  sayi: number;
  balonlar: Omit<Balon, "kume">[];
  /** `mx` and `my`: the middle of the notes it lies among. */
  notlar: { not: number; x: number; y: number; mx: number; my: number }[];
}

/** The folders of one group, each in the one it is in. */
function agaci(yollar: readonly string[], kok: string | null, notlar: readonly number[]): Klasor {
  const agac: Klasor = { yol: kok, altlar: new Map(), notlar: [] };
  for (const not of notlar) {
    const klasor = klasoru(yollar[not] ?? "");
    const kalan = kok ? klasor.slice(kok.length + 1) : klasor;
    let yer = agac;
    let yol = kok ?? "";
    for (const ad of kalan === "" ? [] : kalan.split("/")) {
      yol = yol === "" ? ad : `${yol}/${ad}`;
      const alt = yer.altlar.get(ad) ?? { yol, altlar: new Map(), notlar: [] };
      yer.altlar.set(ad, alt);
      yer = alt;
    }
    yer.notlar.push(not);
  }
  return agac;
}

/** The notes of one folder, the best linked in the middle. */
function tohumlar(veri: HaritaVerisi, notlar: readonly number[]): Icerik {
  const sirali = [...notlar].sort(
    (a, b) =>
      (veri.baglar[b]?.length ?? 0) - (veri.baglar[a]?.length ?? 0) ||
      (veri.gun[a] ?? 0) - (veri.gun[b] ?? 0) ||
      a - b,
  );
  const daireler = sirali.map((not, sira) => {
    const uzak = TOHUM_ADIMI * Math.sqrt(sira + 0.5);
    return {
      not,
      x: uzak * Math.cos(sira * ALTIN_ACI),
      y: uzak * Math.sin(sira * ALTIN_ACI),
      r: noktaBoyu(veri, not),
    };
  });
  const cevre = cevreleyen(daireler);
  return {
    r: cevre.r,
    sayi: notlar.length,
    balonlar: [],
    notlar: daireler.map(({ not, x, y }) => ({
      not,
      x: x - cevre.x,
      y: y - cevre.y,
      mx: 0,
      my: 0,
    })),
  };
}

function doldur(veri: HaritaVerisi, klasor: Klasor, derinlik: number): Icerik {
  const parcalar = [...klasor.altlar.values()].map((alt) => doldur(veri, alt, derinlik + 1));
  if (klasor.notlar.length > 0) {
    parcalar.push(tohumlar(veri, klasor.notlar));
  }
  const daireler = yanYana(parcalar.map(({ r }) => r));
  const cevre = cevreleyen(daireler);
  const icerik: Icerik = {
    r: cevre.r + KENAR,
    sayi: parcalar.reduce((toplam, parca) => toplam + parca.sayi, 0),
    balonlar: [],
    notlar: [],
  };
  icerik.balonlar.push({
    yol: klasor.yol,
    derinlik,
    sayi: icerik.sayi,
    x: 0,
    y: 0,
    r: icerik.r,
  });
  parcalar.forEach((parca, sira) => {
    const { x = 0, y = 0 } = daireler[sira] ?? {};
    const [kx, ky] = [x - cevre.x, y - cevre.y];
    icerik.balonlar.push(...parca.balonlar.map((b) => ({ ...b, x: b.x + kx, y: b.y + ky })));
    icerik.notlar.push(
      ...parca.notlar.map(({ not, ...n }) => ({
        not,
        x: n.x + kx,
        y: n.y + ky,
        mx: n.mx + kx,
        my: n.my + ky,
      })),
    );
  });
  return icerik;
}

export function paketle(veri: HaritaVerisi): Paket {
  const icerikler = veri.kumeler.map(({ klasor, notlar }) =>
    doldur(veri, agaci(veri.yollar, klasor, notlar), 0),
  );
  const daireler = yanYana(
    icerikler.map(({ r }) => r),
    YATIKLIK,
  );
  const yerler = new Float32Array(veri.yollar.length * 2);
  const merkezler = new Float32Array(veri.yollar.length * 2);
  const balonlar = icerikler.flatMap((icerik, kume) => {
    const { x = 0, y = 0 } = daireler[kume] ?? {};
    for (const bu of icerik.notlar) {
      yerler.set([bu.x + x, bu.y + y], bu.not * 2);
      merkezler.set([bu.mx + x, bu.my + y], bu.not * 2);
    }
    return icerik.balonlar.map((balon) => ({ ...balon, kume, x: balon.x + x, y: balon.y + y }));
  });
  return { balonlar, yerler, merkezler };
}

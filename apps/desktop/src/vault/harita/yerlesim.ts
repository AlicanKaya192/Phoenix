import { TAU } from "../../oda/harita/geometri";
import type { Cerceve, Uclu } from "./kamera";
import type { HaritaVerisi } from "./veri";

/*
 * Where every note stands in the ring: the newest nearest to the middle, each
 * group in its slice. The world's unit is about the room of one note; the same
 * notes always give the same picture.
 */

export interface Cizgi {
  bas: Uclu;
  son: Uclu;
  alfa: number;
}

export interface Yerlesim extends Cerceve {
  /** x, y and z of each note, one after the other. */
  yerler: Float32Array;
  /** Where each group's name points at. */
  isaretler: Uclu[];
  cizgiler: Cizgi[];
  /** The ash on the ground: its place and size. */
  toz: { yer: Uclu; boy: number }[];
  /** Where the name of each band stands. */
  bantlar: Uclu[];
  /** The brain in the middle: the height of its own middle, and half its length. */
  beyin: { y: number; yaricap: number };
  /** How far the picture reaches, and how large its grains' cloud around a note is. */
  yaricap: number;
  taneYayi: number;
}

/** Numbers that look random and are the same for the same start. */
export function sahteRastgele(tohum: number): () => number {
  let durum = tohum;
  return () => {
    durum = (durum + 0x6d2b79f5) | 0;
    let t = Math.imul(durum ^ (durum >>> 15), 1 | durum);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

/** `sayi` points on a circle on the ground, or at a height. */
function cember(x: number, z: number, yaricap: number, sayi: number, y = 0): Uclu[] {
  return Array.from({ length: sayi }, (_, i) => {
    const aci = (i / sayi) * TAU;
    return [x + Math.sin(aci) * yaricap, y, z + Math.cos(aci) * yaricap] as const;
  });
}

function cemberCizgisi(yaricap: number, alfa: number, parca: number, y: number): Cizgi[] {
  const noktalar = cember(0, 0, yaricap, parca, y);
  return noktalar.map((bas, i) => ({
    bas,
    son: noktalar[(i + 1) % parca] ?? bas,
    alfa,
  }));
}

/** The four numbers that place one note, the same in every view. */
function notSayilari(sayi: number): (not: number) => [number, number, number, number] {
  const rastgele = sahteRastgele(977 + sayi);
  const dizi = Float32Array.from({ length: sayi * 4 }, rastgele);
  return (not) => [
    dizi[not * 4] ?? 0,
    dizi[not * 4 + 1] ?? 0,
    dizi[not * 4 + 2] ?? 0,
    dizi[not * 4 + 3] ?? 0,
  ];
}

/** The camera's distance, so that the picture's farthest point is well in sight. */
function uzakliga(sinir: readonly Uclu[], kat: number): number {
  return kat * Math.max(0, ...sinir.map((p) => Math.hypot(...p)));
}

/** The ring's bands by age, as shares of its radius: this week, this month, older. */
const BANTLAR = [
  [0.42, 0.53],
  [0.61, 0.75],
  [0.82, 1],
] as const;
/** The brain stands within this. */
const IC = 0.37;
const AY_GUN = 30;
const HAFTA_GUN = 7;

/** The ring rises a little towards its middle, where this week is. */
const koni = (R: number, uzak: number) => R * 0.17 * Math.max(0, 0.91 - uzak / R);

export function yerlestir(veri: HaritaVerisi): Yerlesim {
  const sayi = veri.yollar.length;
  const u = notSayilari(sayi);
  const R = Math.max(8, Math.sqrt(sayi) * 1.7);
  const paylar = veri.kumeler.map((kume) => Math.sqrt(kume.notlar.length));
  const toplam = paylar.reduce((a, b) => a + b, 0);
  const ara = paylar.length > 1 ? 0.09 : 0;
  const cizgiler: Cizgi[] = [];
  const dilimler: { bas: number; genis: number }[] = [];
  // One group alone is all around; its name then stands beside the ring, not behind the brain.
  let aci = paylar.length > 1 ? ara / 2 : -Math.PI / 2;
  const isaretler = paylar.map((pay): Uclu => {
    const genis = ((TAU - paylar.length * ara) * pay) / toplam;
    const orta = aci + genis / 2;
    dilimler.push({ bas: aci, genis });
    if (paylar.length > 1) {
      const kenar = aci - ara / 2;
      cizgiler.push({
        bas: [Math.sin(kenar) * R * IC, koni(R, R * IC), Math.cos(kenar) * R * IC],
        son: [Math.sin(kenar) * R * 1.04, 0, Math.cos(kenar) * R * 1.04],
        alfa: 0.2,
      });
    }
    aci += genis + ara;
    return [Math.sin(orta) * R * 1.07, 0, Math.cos(orta) * R * 1.07];
  });
  const yerler = new Float32Array(sayi * 3);
  for (let i = 0; i < sayi; i++) {
    const dilim = dilimler[veri.kume[i] ?? 0];
    const gun = veri.gun[i] ?? 0;
    const [ic, dis] = BANTLAR[gun <= HAFTA_GUN ? 0 : gun <= AY_GUN ? 1 : 2];
    if (dilim) {
      const [u1, u2, u3] = u(i);
      const uzak = R * (ic + (dis - ic) * u1);
      const yon = dilim.bas + dilim.genis * (0.03 + 0.94 * u2);
      const bag = Math.min(1, (veri.baglar[i]?.length ?? 0) / veri.enCokBag);
      yerler[i * 3] = Math.sin(yon) * uzak;
      yerler[i * 3 + 1] =
        koni(R, uzak) + R * (0.008 + 0.04 * (veri.isi[i] ?? 0) * u3) + R * 0.08 * bag ** 1.5;
      yerler[i * 3 + 2] = Math.cos(yon) * uzak;
    }
  }
  for (const oran of BANTLAR.flat()) {
    cizgiler.push(...cemberCizgisi(R * oran, 0.2, 120, koni(R, R * oran)));
  }
  cizgiler.push(...cemberCizgisi(R * IC, 0.3, 96, koni(R, R * IC)));
  // It hangs in the very middle, as high as the band around it.
  const beyin = { y: koni(R, R * IC), yaricap: R * 0.33 };
  const sinir: Uclu[] = [...cember(0, 0, R * 1.1, 16), [0, beyin.y + 0.76 * beyin.yaricap, 0]];
  return {
    yerler,
    isaretler,
    cizgiler,
    toz: halkaTozu(R, sayi),
    bantlar: BANTLAR.map(([, dis]) => {
      const uzak = R * (dis + 0.05);
      return [0, koni(R, uzak), uzak];
    }),
    beyin,
    yaricap: R * 1.1,
    taneYayi: R / 5,
    sinir,
    uzaklik: uzakliga(sinir, 2.15),
    bakisY: R * 0.05,
  };
}

/** Most of the ring's ash lies between and around its bands. */
function halkaTozu(R: number, sayi: number): Yerlesim["toz"] {
  const YOLLAR = [0.57, 0.79, 1.07, 1.07, 1.2, 1.36];
  const rastgele = sahteRastgele(556 + sayi);
  const adet = Math.max(2200, Math.min(4200, 4400 - Math.floor(sayi * 0.3)));
  return Array.from({ length: adet }, () => {
    const serbest = rastgele() < 0.22;
    const aci = rastgele() * TAU;
    const pay = rastgele();
    const yol = YOLLAR[Math.floor(rastgele() * YOLLAR.length)] ?? 1;
    const uzak = serbest ? R * 2.6 * pay ** 0.7 : R * (yol + (pay + rastgele() - 1) * 0.035);
    return {
      yer: [Math.sin(aci) * uzak, koni(R, uzak), Math.cos(aci) * uzak] as const,
      boy: serbest ? 0.55 + rastgele() * 0.6 : 0.8 + rastgele() * 0.7,
    };
  });
}

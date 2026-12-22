import { TAU } from "../../oda/harita/geometri";
import type { Cerceve, Gorunum, Uclu } from "./kamera";
import type { HaritaVerisi } from "./veri";

/*
 * Where every note stands in each of the three views. The world's unit is about
 * the room of one note; the same notes always give the same picture.
 */

export interface KumeYeri {
  x: number;
  z: number;
  yaricap: number;
  /** The height of the group's middle. */
  ortaY: number;
  /** Where the group's name points at. */
  isaret: Uclu;
}

/** `ton` is the group whose tone it has, or `null` for the ground's own. */
export interface Cizgi {
  bas: Uclu;
  son: Uclu;
  alfa: number;
  ton: number | null;
}

export interface BantYazisi {
  bant: number;
  yer: Uclu;
}

export interface Yerlesim extends Cerceve {
  gorunum: Gorunum;
  /** x, y and z of each note, one after the other. */
  yerler: Float32Array;
  kumeler: KumeYeri[];
  cizgiler: Cizgi[];
  /** The ash on the ground: its place and size. */
  toz: { yer: Uclu; boy: number }[];
  bantlar: BantYazisi[];
  /** The wire ball in the middle of the ring. */
  kure: { y: number; yaricap: number } | null;
  /** How far the picture reaches, and how large its grains' cloud around a note is. */
  yaricap: number;
  taneYayi: number;
  tanecikYassiligi: number;
}

/** The golden ratio's fraction spreads what is counted without a pattern. */
const ALTIN = 0.618;
const kesir = (x: number) => x - Math.floor(x);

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

interface Daire {
  x: number;
  z: number;
  yaricap: number;
}

interface Merkezler {
  daireler: Daire[];
  ortalama: number;
  yaricap: number;
}

/** The rings are longer towards the viewer, so the slant leaves them round. */
const UZATMA = 1.3;

/** The first group in the middle, the others around it in one ring or two. */
function merkezler({ kumeler }: HaritaVerisi): Merkezler {
  const r = kumeler.map((kume) => Math.sqrt(kume.notlar.length));
  const [ilk = 0, ...otekiler] = r;
  if (r.length === 0) {
    return { daireler: [], ortalama: 4, yaricap: 16 };
  }
  const ortalama = r.reduce((toplam, bir) => toplam + bir, 0) / r.length;
  const ara = (r.length <= 5 ? 0.12 : 0.38) * ortalama;
  const enGenis = Math.max(0, ...otekiler);
  const cevre = (siralar: readonly number[]) =>
    siralar.reduce((toplam, sira) => toplam + 2 * (r[sira] ?? 0) + ara, 0);
  const hepsi = otekiler.map((_, sira) => sira + 1);
  const icYaricap = ilk + ara + enGenis;
  const halkalar: { siralar: number[]; yaricap: number }[] = [];
  if (cevre(hepsi) / TAU <= 1.5 * icYaricap) {
    halkalar.push({ siralar: hepsi, yaricap: Math.max(cevre(hepsi) / TAU, icYaricap) });
  } else {
    let sigan = 0;
    while (sigan < hepsi.length && cevre(hepsi.slice(0, sigan + 1)) <= TAU * icYaricap) {
      sigan++;
    }
    halkalar.push(
      { siralar: hepsi.slice(0, sigan), yaricap: icYaricap },
      { siralar: hepsi.slice(sigan), yaricap: icYaricap + 2 * enGenis + ara },
    );
  }
  const daireler: Daire[] = [{ x: 0, z: 0, yaricap: ilk }];
  let yaricap = ilk;
  halkalar.forEach(({ siralar, yaricap: R }, kacinci) => {
    const toplam = cevre(siralar);
    const ilkYay = (2 * (r[siralar[0] ?? 0] ?? 0) + ara) / (toplam || 1);
    let aci = kacinci === 0 ? 0.3 : Math.PI / 4 - ilkYay * Math.PI;
    for (const sira of siralar) {
      const bu = r[sira] ?? 0;
      const yay = ((2 * bu + ara) / toplam) * TAU;
      const orta = aci + yay / 2;
      aci += yay;
      daireler[sira] = { x: Math.sin(orta) * R, z: Math.cos(orta) * R * UZATMA, yaricap: bu };
      yaricap = Math.max(yaricap, R * UZATMA + bu);
    }
  });
  return { daireler, ortalama, yaricap };
}

/** Which edges of a square a level crosses, by the corners above it (marching squares). */
const KENARLAR: readonly (readonly [number, number])[][] = [
  [],
  [[3, 0]],
  [[0, 1]],
  [[3, 1]],
  [[1, 2]],
  [
    [3, 0],
    [1, 2],
  ],
  [[0, 2]],
  [[3, 2]],
  [[2, 3]],
  [[0, 2]],
  [
    [0, 1],
    [2, 3],
  ],
  [[1, 2]],
  [[1, 3]],
  [[0, 1]],
  [[3, 0]],
  [],
];
const SEVIYELER = [
  { deger: 0.12, alfa: 0.2 },
  { deger: 0.25, alfa: 0.28 },
  { deger: 0.45, alfa: 0.36 },
  { deger: 0.7, alfa: 0.46 },
];
const IZGARA = 84;

/** Lines of equal height on the ground, as if every group were a hill. */
function yukseltiler({ daireler, yaricap }: Merkezler, tohum: number): Cizgi[] {
  const E = yaricap * 1.3;
  const rastgele = sahteRastgele(tohum);
  const lekeler = daireler.flatMap((daire) => [
    { x: daire.x, z: daire.z, yayilim: 0.62 * daire.yaricap, guc: 1 },
    ...[0, 1, 2].map(() => {
      const aci = rastgele() * TAU;
      const uzak = (0.45 + 0.4 * rastgele()) * daire.yaricap;
      return {
        x: daire.x + Math.sin(aci) * uzak,
        z: daire.z + Math.cos(aci) * uzak,
        yayilim: 0.4 * daire.yaricap,
        guc: 0.55,
      };
    }),
  ]);
  const adim = (2 * E) / IZGARA;
  const alan: number[] = [];
  for (let j = 0; j <= IZGARA; j++) {
    for (let i = 0; i <= IZGARA; i++) {
      const [x, z] = [-E + i * adim, -E + j * adim];
      alan.push(
        lekeler.reduce(
          (toplam, leke) =>
            toplam +
            leke.guc * Math.exp(-((x - leke.x) ** 2 + (z - leke.z) ** 2) / (2 * leke.yayilim ** 2)),
          0,
        ),
      );
    }
  }
  const deger = (i: number, j: number) => alan[j * (IZGARA + 1) + i] ?? 0;
  const cizgiler: Cizgi[] = [];
  for (const seviye of SEVIYELER) {
    for (let j = 0; j < IZGARA; j++) {
      for (let i = 0; i < IZGARA; i++) {
        const v = [deger(i, j), deger(i + 1, j), deger(i + 1, j + 1), deger(i, j + 1)] as const;
        const oran = (a: number, b: number) => (seviye.deger - a) / (b - a);
        const [x, z] = [-E + i * adim, -E + j * adim];
        const kenarda = (kenar: number): Uclu => {
          switch (kenar) {
            case 0:
              return [x + oran(v[0], v[1]) * adim, 0, z];
            case 1:
              return [x + adim, 0, z + oran(v[1], v[2]) * adim];
            case 2:
              return [x + oran(v[3], v[2]) * adim, 0, z + adim];
            default:
              return [x, 0, z + oran(v[0], v[3]) * adim];
          }
        };
        const durum = v.reduce((bit, bu, sira) => bit | (bu > seviye.deger ? 1 << sira : 0), 0);
        for (const [a, b] of KENARLAR[durum] ?? []) {
          cizgiler.push({ bas: kenarda(a), son: kenarda(b), alfa: seviye.alfa, ton: null });
        }
      }
    }
  }
  return cizgiler;
}

function zeminTozu(yaricap: number, sayi: number, tohum: number): Yerlesim["toz"] {
  const rastgele = sahteRastgele(tohum);
  const adet = Math.max(1200, Math.min(2600, 2800 - Math.floor(sayi * 0.3)));
  return Array.from({ length: adet }, () => {
    const aci = rastgele() * TAU;
    const uzak = yaricap * 2.6 * rastgele() ** 0.7;
    return {
      yer: [Math.sin(aci) * uzak, 0, Math.cos(aci) * uzak] as const,
      boy: 0.55 + rastgele() * 0.6,
    };
  });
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
    ton: null,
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

function kumeGorunumu(veri: HaritaVerisi): Yerlesim {
  const sayi = veri.yollar.length;
  const orta = merkezler(veri);
  const u = notSayilari(sayi);
  const sinir: Uclu[] = [];
  let yukseklik = 4;
  const kumeler = orta.daireler.map((daire, sira): KumeYeri => {
    const { x, z, yaricap } = daire;
    const ortaY = yaricap * (0.34 + 0.14 * kesir(sira * ALTIN));
    const tepe = ortaY + 0.55 * yaricap;
    yukseklik = Math.max(yukseklik, tepe);
    sinir.push(...cember(x, z, yaricap, 8, ortaY), [x, tepe, z], [x, 0, z]);
    return { x, z, yaricap, ortaY, isaret: [x, tepe, z] };
  });
  if (kumeler.length === 0) {
    sinir.push(...cember(0, 0, orta.yaricap, 16));
  }
  const yerler = new Float32Array(sayi * 3);
  for (let i = 0; i < sayi; i++) {
    const kume = kumeler[veri.kume[i] ?? 0];
    if (kume) {
      const [u1, u2, u3] = u(i);
      const uzak = kume.yaricap * u1 ** 0.45 * (1 - 0.45 * Math.sqrt(veri.isi[i] ?? 0));
      const enlem = 2 * u3 - 1;
      const yatay = uzak * Math.sqrt(1 - enlem * enlem);
      yerler[i * 3] = kume.x + yatay * Math.sin(u2 * TAU);
      yerler[i * 3 + 1] = Math.max(0.02 * kume.yaricap, kume.ortaY + uzak * enlem * 0.55);
      yerler[i * 3 + 2] = kume.z + yatay * Math.cos(u2 * TAU);
    }
  }
  return {
    gorunum: "kume",
    yerler,
    kumeler,
    cizgiler: yukseltiler(orta, 31 + sayi),
    toz: zeminTozu(orta.yaricap, sayi, 555 + sayi),
    bantlar: [],
    kure: null,
    yaricap: orta.yaricap,
    taneYayi: orta.ortalama,
    tanecikYassiligi: 1,
    sinir,
    uzaklik: uzakliga(sinir, 2.8),
    bakisY: yukseklik * 0.3,
  };
}

/** The ring's bands by age, as shares of its radius: this week, this month, older. */
const BANTLAR = [
  [0.24, 0.4],
  [0.52, 0.7],
  [0.82, 1],
] as const;
const AY_GUN = 30;
const HAFTA_GUN = 7;

/** The ring rises a little towards its middle, where this week is. */
const koni = (R: number, uzak: number) => R * 0.17 * Math.max(0, 0.91 - uzak / R);

function halkaGorunumu(veri: HaritaVerisi): Yerlesim {
  const sayi = veri.yollar.length;
  const u = notSayilari(sayi);
  const R = Math.max(8, Math.sqrt(sayi) * 1.7);
  const paylar = veri.kumeler.map((kume) => Math.sqrt(kume.notlar.length));
  const toplam = paylar.reduce((a, b) => a + b, 0);
  const ara = paylar.length > 1 ? 0.09 : 0;
  const cizgiler: Cizgi[] = [];
  const dilimler: { bas: number; genis: number }[] = [];
  let aci = ara / 2;
  const kumeler = paylar.map((pay): KumeYeri => {
    const genis = ((TAU - paylar.length * ara) * pay) / toplam;
    const orta = aci + genis / 2;
    dilimler.push({ bas: aci, genis });
    if (paylar.length > 1) {
      const kenar = aci - ara / 2;
      cizgiler.push({
        bas: [Math.sin(kenar) * R * 0.22, koni(R, R * 0.22), Math.cos(kenar) * R * 0.22],
        son: [Math.sin(kenar) * R * 1.04, 0, Math.cos(kenar) * R * 1.04],
        alfa: 0.2,
        ton: null,
      });
    }
    aci += genis + ara;
    return {
      x: Math.sin(orta) * R * 0.62,
      z: Math.cos(orta) * R * 0.62,
      yaricap: R * 0.2,
      ortaY: 0,
      isaret: [Math.sin(orta) * R * 1.07, 0, Math.cos(orta) * R * 1.07],
    };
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
  cizgiler.push(...cemberCizgisi(R * 0.13, 0.3, 64, koni(R, R * 0.13)));
  const sinir: Uclu[] = [...cember(0, 0, R * 1.1, 16), [0, R * 0.28, 0]];
  return {
    gorunum: "halka",
    yerler,
    kumeler,
    cizgiler,
    toz: halkaTozu(R, sayi),
    bantlar: BANTLAR.map(([, dis], bant) => {
      const uzak = R * (dis + 0.055);
      return { bant, yer: [0, koni(R, uzak), uzak] };
    }),
    kure: { y: koni(R, 0) + R * 0.03, yaricap: R * 0.085 },
    yaricap: R * 1.1,
    taneYayi: R / 5,
    tanecikYassiligi: 0.35,
    sinir,
    uzaklik: uzakliga(sinir, 2.15),
    bakisY: R * 0.05,
  };
}

/** Most of the ring's ash lies between and around its bands. */
function halkaTozu(R: number, sayi: number): Yerlesim["toz"] {
  const YOLLAR = [0.46, 0.76, 1.07, 1.07, 1.2, 1.36];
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

function duzlemGorunumu(veri: HaritaVerisi): Yerlesim {
  const sayi = veri.yollar.length;
  const orta = merkezler(veri);
  const u = notSayilari(sayi);
  const igne = 1.6 * orta.ortalama;
  const sinir: Uclu[] = [];
  const cizgiler: Cizgi[] = [];
  const kumeler = orta.daireler.map(({ x, z, yaricap }, sira): KumeYeri => {
    const tepe = orta.ortalama * (0.9 + kesir(sira * ALTIN));
    sinir.push(...cember(x, z, yaricap * 1.15, 8), [x, tepe, z]);
    cizgiler.push({ bas: [x, 0, z], son: [x, tepe, z], alfa: 0.75, ton: null });
    return { x, z, yaricap, ortaY: 0, isaret: [x, tepe, z] };
  });
  if (kumeler.length === 0) {
    sinir.push(...cember(0, 0, orta.yaricap, 16));
  }
  const yerler = new Float32Array(sayi * 3);
  for (let i = 0; i < sayi; i++) {
    const kume = kumeler[veri.kume[i] ?? 0];
    if (kume) {
      const [u1, u2, u3] = u(i);
      const uzak = kume.yaricap * 1.15 * u1 ** 0.6 * (1 - 0.35 * Math.sqrt(veri.isi[i] ?? 0));
      const [x, z] = [kume.x + Math.sin(u2 * TAU) * uzak, kume.z + Math.cos(u2 * TAU) * uzak];
      const bag = veri.baglar[i]?.length ?? 0;
      const oneCikan = bag >= veri.esik;
      const y = oneCikan
        ? igne * (0.25 + 0.75 * Math.min(1, bag / veri.enCokBag))
        : 0.04 * kume.yaricap * u3;
      if (oneCikan) {
        cizgiler.push({ bas: [x, 0, z], son: [x, y, z], alfa: 0.5, ton: veri.kume[i] ?? 0 });
      }
      yerler.set([x, y, z], i * 3);
    }
  }
  cizgiler.push(
    ...yukseltiler(orta, 31 + sayi).map((cizgi) => ({ ...cizgi, alfa: cizgi.alfa * 1.5 })),
    ...izgara(orta.yaricap),
  );
  return {
    gorunum: "duzlem",
    yerler,
    kumeler,
    cizgiler,
    toz: zeminTozu(orta.yaricap, sayi, 557 + sayi),
    bantlar: [],
    kure: null,
    yaricap: orta.yaricap,
    taneYayi: orta.ortalama,
    tanecikYassiligi: 0.12,
    sinir,
    uzaklik: uzakliga(sinir, 2.8),
    bakisY: 0,
  };
}

/** A fine grid that fades with the distance. */
function izgara(yaricap: number): Cizgi[] {
  const PARCA = 10;
  const E = yaricap * 2.6;
  const adim = yaricap / 6;
  const n = Math.ceil(E / adim);
  const cizgiler: Cizgi[] = [];
  for (let i = -n; i <= n; i++) {
    for (let j = 0; j < PARCA; j++) {
      const bas = -E + (2 * E * j) / PARCA;
      const son = -E + (2 * E * (j + 1)) / PARCA;
      const uzak = Math.hypot(i * adim, (bas + son) / 2) / E;
      const alfa = (i % 4 === 0 ? 0.26 : 0.13) * Math.max(0, 1 - uzak * uzak);
      if (alfa >= 0.01) {
        cizgiler.push(
          { bas: [i * adim, 0, bas], son: [i * adim, 0, son], alfa, ton: null },
          { bas: [bas, 0, i * adim], son: [son, 0, i * adim], alfa, ton: null },
        );
      }
    }
  }
  return cizgiler;
}

const KURUCU: Record<Gorunum, (veri: HaritaVerisi) => Yerlesim> = {
  kume: kumeGorunumu,
  halka: halkaGorunumu,
  duzlem: duzlemGorunumu,
};

export function yerlestir(veri: HaritaVerisi, gorunum: Gorunum): Yerlesim {
  return KURUCU[gorunum](veri);
}

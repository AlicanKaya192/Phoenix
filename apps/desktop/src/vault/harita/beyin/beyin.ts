import { sahteRastgele } from "../yerlesim";

/*
 * The brain's shape as the graphics card takes it, and what runs over it. The file
 * holds only the points (see tools/make_brain.py); the triangles between them are
 * those of a sphere that is split again and again, in the same order as there.
 */

/** x, y, z · the direction it faces · how high on a ridge · how far from its neuron · which one. */
export const BEYIN_UCU = 9;
/** x, y, z · where it is thrown while it flickers · how far along · which link. */
export const LIF_UCU = 8;
/** Where the link begins, bends to and ends · which one. */
export const VURU_UCU = 10;
/** x, y, z · how large · which link brings it what it answers to. */
export const NORON_UCU = 5;

export interface BeyinVerisi {
  /** Each part has its own triangles, few enough points to count with 16 bits. */
  parcalar: { uclar: Float32Array; ucgenler: Uint16Array }[];
  /** The fibres between the neurons inside, as pairs of ends. */
  lifler: Float32Array;
  /** What goes along each of them. */
  vurular: Float32Array;
  noronlar: Float32Array;
}

interface Kure {
  sayi: number;
  ucgenler: Uint16Array;
}

interface Parca {
  /** Where the points lie before they are lifted, and which way that is. */
  konum: Float32Array;
  yon: Float32Array;
  kivrim: Float32Array;
  ucgenler: Uint16Array;
}

const DUZEYLER = { kabuk: 6, beyincik: 5, sap: 4 };
const OLCEK = 24_000;
/** As in make_brain.py: the fold that stays where it is, and how far the others are lifted. */
const KABUK = { orta: 0.72, yukseklik: 0.056 };
const BEYINCIK = { orta: 0.6, yukseklik: 0.022 };

/** The numbers of a sphere's triangles; its points come in the order in which they are first met. */
function kure(duzey: number): Kure {
  let ucgenler = [
    0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1,
    8, 3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1,
  ];
  let sayi = 12;
  for (let adim = 0; adim < duzey; adim++) {
    const ortalar = new Map<number, number>();
    const yeni: number[] = [];
    const orta = (a: number, b: number): number => {
      const anahtar = Math.min(a, b) * 65_536 + Math.max(a, b);
      const bilinen = ortalar.get(anahtar);
      if (bilinen !== undefined) {
        return bilinen;
      }
      ortalar.set(anahtar, sayi);
      sayi += 1;
      return sayi - 1;
    };
    for (let i = 0; i < ucgenler.length; i += 3) {
      const [a = 0, b = 0, c = 0] = [ucgenler[i], ucgenler[i + 1], ucgenler[i + 2]];
      const [ab, bc, ca] = [orta(a, b), orta(b, c), orta(c, a)];
      yeni.push(a, ab, ca, b, bc, ab, c, ca, bc, ab, bc, ca);
    }
    ucgenler = yeni;
  }
  return { sayi, ucgenler: Uint16Array.from(ucgenler) };
}

/** The direction each point faces: that of the triangles around it. */
function yonler(konum: Float32Array, ucgenler: Uint16Array): Float32Array {
  const yon = new Float32Array(konum.length);
  const al = (i: number) => konum[i] ?? 0;
  for (let i = 0; i < ucgenler.length; i += 3) {
    const [a, b, c] = [ucgenler[i] ?? 0, ucgenler[i + 1] ?? 0, ucgenler[i + 2] ?? 0].map(
      (n) => n * 3,
    );
    if (a === undefined || b === undefined || c === undefined) {
      continue;
    }
    const [ux, uy, uz] = [al(b) - al(a), al(b + 1) - al(a + 1), al(b + 2) - al(a + 2)];
    const [vx, vy, vz] = [al(c) - al(a), al(c + 1) - al(a + 1), al(c + 2) - al(a + 2)];
    const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    for (const uc of [a, b, c]) {
      for (const eksen of [0, 1, 2]) {
        yon[uc + eksen] = (yon[uc + eksen] ?? 0) + (n[eksen] ?? 0);
      }
    }
  }
  for (let i = 0; i < yon.length; i += 3) {
    const boy = Math.hypot(yon[i] ?? 0, yon[i + 1] ?? 0, yon[i + 2] ?? 0) || 1;
    for (const eksen of [0, 1, 2]) {
      yon[i + eksen] = (yon[i + eksen] ?? 0) / boy;
    }
  }
  return yon;
}

/** One part as it is seen: lifted at its ridges, and on the side it is on. */
function parcaYap(
  taban: Float32Array,
  tabanYonu: Float32Array,
  kivrim: Float32Array,
  { ucgenler }: Kure,
  yukseklik: (x: number, kivrim: number) => number,
  aynada: boolean,
): Parca {
  const konum = new Float32Array(taban.length);
  for (let i = 0; i < kivrim.length; i++) {
    const kalkma = yukseklik(taban[i * 3] ?? 0, kivrim[i] ?? 0);
    for (const eksen of [0, 1, 2]) {
      const s = i * 3 + eksen;
      const yer = (taban[s] ?? 0) + (tabanYonu[s] ?? 0) * kalkma;
      konum[s] = aynada && eksen === 0 ? -yer : yer;
    }
  }
  // Seen in a mirror, the triangles would face inwards.
  const cevrik = aynada
    ? ucgenler.map((_, i) => ucgenler[i % 3 === 0 ? i : i % 3 === 1 ? i + 1 : i - 1] ?? 0)
    : ucgenler;
  return { konum, yon: yonler(konum, cevrik), kivrim, ucgenler: cevrik };
}

type Yer = [number, number, number];

interface Noron {
  yer: Yer;
  boy: number;
  /** The link whose arrival it answers. */
  faz: number;
}

/** How many neurons are in each half of the cortex, and in each half of the cerebellum. */
const NORON_SAYISI = { kabuk: 74, beyincik: 12 };
/** They lie between these shares of the way from the middle of their part to its surface. */
const ICERIDE = [0.42, 0.94] as const;
const NORON_ARASI = 0.12;

const uzaklik = (a: Yer, b: Yer) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** Neurons inside one part, none too near another. */
function noronlariKoy({ konum }: Parca, sayi: number, rastgele: () => number): Noron[] {
  const nokta = (uc: number): Yer => [
    konum[uc * 3] ?? 0,
    konum[uc * 3 + 1] ?? 0,
    konum[uc * 3 + 2] ?? 0,
  ];
  const uclar = konum.length / 3;
  const orta: Yer = [0, 0, 0];
  for (let uc = 0; uc < uclar; uc++) {
    nokta(uc).forEach((deger, eksen) => {
      orta[eksen] = (orta[eksen] ?? 0) + deger / uclar;
    });
  }
  const noronlar: Noron[] = [];
  for (let deneme = 0; deneme < 6_000 && noronlar.length < sayi; deneme++) {
    const yuzey = nokta(Math.floor(rastgele() * uclar));
    // The cube root spreads them evenly over the room, not towards the middle.
    const pay = ICERIDE[0] + (ICERIDE[1] - ICERIDE[0]) * Math.cbrt(rastgele());
    const yer = yuzey.map((deger, e) => (orta[e] ?? 0) + (deger - (orta[e] ?? 0)) * pay) as Yer;
    if (noronlar.every((oteki) => uzaklik(oteki.yer, yer) > NORON_ARASI)) {
      noronlar.push({ yer, boy: 0.6 + 0.7 * rastgele() ** 2, faz: rastgele() });
    }
  }
  return noronlar;
}

/** Each neuron reaches the nearest ones; some reach far, so that all of it hangs together. */
const YAKIN_BAG = 3;
const UZAK_BAG = 12;

function baglariKur(noronlar: readonly Noron[], rastgele: () => number): [number, number][] {
  const baglar = new Map<string, [number, number]>();
  const bagla = (a: number, b: number) => {
    if (a !== b) {
      baglar.set(`${Math.min(a, b)} ${Math.max(a, b)}`, [a, b]);
    }
  };
  noronlar.forEach(({ yer }, bu) => {
    noronlar
      .map((oteki, sira) => ({ sira, uzak: uzaklik(yer, oteki.yer) }))
      .sort((a, b) => a.uzak - b.uzak)
      .slice(1, 1 + YAKIN_BAG)
      .forEach(({ sira }) => {
        bagla(bu, sira);
      });
  });
  for (let i = 0; i < UZAK_BAG; i++) {
    bagla(Math.floor(rastgele() * noronlar.length), Math.floor(rastgele() * noronlar.length));
  }
  return [...baglar.values()];
}

/** A current is several strands thrown apart; the first is the fibre itself, which stays. */
const TEL_SAYISI = 3;
const LIF_PARCASI = 14;
const SAVRULMA = 0.055;
const BUKULME = 0.22;

/** The fibres between the neurons, and what runs along them. */
function agiKur(noronlar: Noron[], rastgele: () => number) {
  const [lifler, vurular]: [number[], number[]] = [[], []];
  for (const [bir, oteki] of baglariKur(noronlar, rastgele)) {
    const [bas, son] = [noronlar[bir], noronlar[oteki]];
    if (!bas || !son) {
      continue;
    }
    const faz = rastgele();
    son.faz = faz;
    const uzak = uzaklik(bas.yer, son.yer);
    const buk = bas.yer.map(
      (deger, e) => (deger + (son.yer[e] ?? 0)) / 2 + (rastgele() - 0.5) * BUKULME * uzak,
    ) as Yer;
    vurular.push(...bas.yer, ...buk, ...son.yer, faz);
    const nokta = (t: number) =>
      [0, 1, 2].map(
        (e) =>
          (1 - t) ** 2 * (bas.yer[e] ?? 0) +
          2 * t * (1 - t) * (buk[e] ?? 0) +
          t * t * (son.yer[e] ?? 0),
      ) as Yer;
    for (let tel = 0; tel < TEL_SAYISI; tel++) {
      const sapmalar = Array.from({ length: LIF_PARCASI + 1 }, (_, i): Yer => {
        // Its ends stay at the neurons.
        const guc = tel === 0 ? 0 : SAVRULMA * Math.sin((Math.PI * i) / LIF_PARCASI);
        return [(rastgele() - 0.5) * guc, (rastgele() - 0.5) * guc, (rastgele() - 0.5) * guc];
      });
      for (let i = 0; i < LIF_PARCASI; i++) {
        for (const uc of [i, i + 1]) {
          const t = uc / LIF_PARCASI;
          lifler.push(...nokta(t), ...(sapmalar[uc] as Yer), t, faz);
        }
      }
    }
  }
  return { lifler: Float32Array.from(lifler), vurular: Float32Array.from(vurular) };
}

let hazir: BeyinVerisi | null = null;

/** Takes a moment the first time; the brain is the same for as long as the window is open. */
export function beyniKur(kodlu: string): BeyinVerisi {
  if (hazir) {
    return hazir;
  }
  const bayt = Uint8Array.from(atob(kodlu), (harf) => harf.charCodeAt(0));
  const kureler = {
    kabuk: kure(DUZEYLER.kabuk),
    beyincik: kure(DUZEYLER.beyincik),
    sap: kure(DUZEYLER.sap),
  };
  let okunan = 0;
  const gorus = new DataView(bayt.buffer);
  const konumOku = ({ sayi }: Kure) => {
    const konum = Float32Array.from(
      { length: sayi * 3 },
      (_, i) => gorus.getInt16(okunan + i * 2, true) / OLCEK,
    );
    okunan += sayi * 6;
    return konum;
  };
  const kivrimOku = ({ sayi }: Kure) => {
    const kivrim = Float32Array.from({ length: sayi }, (_, i) => (bayt[okunan + i] ?? 0) / 255);
    okunan += sayi;
    return kivrim;
  };
  const kabuk = konumOku(kureler.kabuk);
  const beyincik = konumOku(kureler.beyincik);
  const sap = konumOku(kureler.sap);
  const kabukYonu = yonler(kabuk, kureler.kabuk.ucgenler);
  const beyincikYonu = yonler(beyincik, kureler.beyincik.ucgenler);
  // Beside the other half there is no room to swell.
  const kabukYuksek = (x: number, kivrim: number) =>
    (kivrim - KABUK.orta) * KABUK.yukseklik * Math.min(1, Math.max(0.25, (x - 0.02) / 0.1));
  const beyincikYuksek = (_: number, kivrim: number) =>
    (kivrim - BEYINCIK.orta) * BEYINCIK.yukseklik;
  const yarilar = [false, true].map((aynada) =>
    parcaYap(kabuk, kabukYonu, kivrimOku(kureler.kabuk), kureler.kabuk, kabukYuksek, aynada),
  );
  const yapraklar = kivrimOku(kureler.beyincik);
  const otekiler = [false, true].map((aynada) =>
    parcaYap(beyincik, beyincikYonu, yapraklar, kureler.beyincik, beyincikYuksek, aynada),
  );
  const sapYonu = yonler(sap, kureler.sap.ucgenler);
  otekiler.push(parcaYap(sap, sapYonu, kivrimOku(kureler.sap), kureler.sap, () => 0, false));

  const rastgele = sahteRastgele(2_612);
  const [beyincikler, sapi] = [otekiler.slice(0, 2), otekiler.slice(2)];
  const gruplar = [
    ...yarilar.map((parca) => noronlariKoy(parca, NORON_SAYISI.kabuk, rastgele)),
    ...beyincikler.map((parca) => noronlariKoy(parca, NORON_SAYISI.beyincik, rastgele)),
  ];
  const noronlar = gruplar.flat();
  const ag = agiKur(noronlar, rastgele);
  const parcalar = [...yarilar, ...beyincikler, ...sapi].map((parca, sira) => ({
    uclar: uclariYaz(parca, gruplar[sira] ?? []),
    ucgenler: parca.ucgenler,
  }));
  hazir = {
    parcalar,
    ...ag,
    noronlar: Float32Array.from(noronlar.flatMap(({ yer, boy, faz }) => [...yer, boy, faz])),
  };
  return hazir;
}

/** No neuron is near: nothing of what they do is seen there. */
const UZAKTA = 9;

/** The points of a part, each with the neuron that lights it from inside. */
function uclariYaz({ konum, yon, kivrim }: Parca, noronlar: readonly Noron[]): Float32Array {
  const uclar = new Float32Array(kivrim.length * BEYIN_UCU);
  for (let uc = 0; uc < kivrim.length; uc++) {
    const [s, k] = [uc * BEYIN_UCU, uc * 3];
    let [enKare, faz] = [UZAKTA * UZAKTA, 0];
    for (const noron of noronlar) {
      const [x, y, z] = noron.yer;
      const kare =
        (x - (konum[k] ?? 0)) ** 2 +
        (y - (konum[k + 1] ?? 0)) ** 2 +
        (z - (konum[k + 2] ?? 0)) ** 2;
      if (kare < enKare) {
        [enKare, faz] = [kare, noron.faz];
      }
    }
    uclar.set(konum.subarray(k, k + 3), s);
    uclar.set(yon.subarray(k, k + 3), s + 3);
    uclar[s + 6] = kivrim[uc] ?? 0;
    uclar[s + 7] = Math.sqrt(enKare);
    uclar[s + 8] = faz;
  }
  return uclar;
}

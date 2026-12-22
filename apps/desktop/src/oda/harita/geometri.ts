import type { HaritaProjesi } from "./haritaVerisi";

/*
 * The team map without a page: where every agent, project and line is on a flat
 * plane, and how that plane is seen from the camera. One project opens as a fan,
 * all projects together form a wheel; `tau` runs from the wheel (0) to the fan (1).
 */

export interface Nokta {
  x: number;
  y: number;
}

/** A point on the screen and how much nearer (above 1) or farther it looks. */
export interface Izdusum extends Nokta {
  s: number;
}

export interface Alan {
  w: number;
  h: number;
  /** What the open panel takes from the right. */
  sag: number;
}

export interface AjanYeri {
  aci: number;
  alfa: number;
  /** 0 in the wheel, 1 in the open fan. */
  kap: number;
  /** The line from the hub to the agent. */
  tel: Nokta[];
  dugum: Nokta;
  ikon: Nokta;
}

export interface Dilim {
  anahtar: string;
  orta: number;
  genis: number;
  alfa: number;
  onayVar: boolean;
}

/** A project's name beside the wheel, with the line that leads to it. */
export interface Kunye extends Nokta {
  anahtar: string;
  dilim: number;
  /** 1 on the right of the wheel, -1 on the left. */
  taraf: 1 | -1;
  cizgi: Nokta[];
}

/** The open project's name, drawn large behind the lines. */
export interface DevAd extends Nokta {
  metin: string;
  boy: number;
  olcek: number;
  alfa: number;
}

export interface Geometri {
  /** The eased `tau`. */
  e: number;
  merkez: Nokta;
  rx: number;
  ry: number;
  /** The wheel's radius. */
  carkR: number;
  gobekR: number;
  /** The width left beside the panel. */
  genislik: number;
  dilimler: Dilim[];
  ajanlar: Map<string, AjanYeri>;
  kunyeler: Kunye[];
  kunyeAlfa: number;
  devAd: DevAd | null;
  egim: number;
  odakSira: number;
}

export const RAD = Math.PI / 180;
export const TAU = Math.PI * 2;
/** The perspective's focal length, in pixels. */
const ODAK = 1100;
const EGIM = { cark: 24, yelpaze: 16 };
/** How far the pointer may turn the scene, in degrees. */
export const EGILME = { yatay: 10, dikey: 5 };
/** The layers' depths in pixels, towards the viewer. */
export const DERINLIK = { ad: -260, yay: -90, ikon: 24, hap: 44, dugum: 64, onay: 56 };
/** How wide the fan opens for one to eight agents, in degrees. */
const YELPAZE = [0, 0, 56, 84, 100, 116, 128, 138, 146];
const TEL_PARCASI = 28;
const DILIM_ARASI = 7 * RAD;
/** Between the names beside the wheel; the slant takes a quarter of it away. */
const KUNYE_ADIMI = 80;
const HARF_ORANI = 0.56;

export const ara = (a: number, b: number, t: number) => a + (b - a) * t;
export const sinirla = (deger: number, az: number, cok: number) =>
  Math.max(az, Math.min(cok, deger));
const yumusat = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

/** The shorter way round from one angle to another. */
export function aciFarki(a: number, b: number): number {
  const d = (a - b) % TAU;
  return d > Math.PI ? d - TAU : d < -Math.PI ? d + TAU : d;
}

/** The point a share of the way along a line. */
export function telNoktasi(tel: readonly Nokta[], pay: number): Nokta {
  const f = sinirla(pay, 0, 1) * (tel.length - 1);
  const i = Math.min(tel.length - 2, Math.floor(f));
  const [bas, son] = [tel[i], tel[i + 1]];
  if (!bas || !son) {
    throw new Error("a line needs at least two points");
  }
  return { x: ara(bas.x, son.x, f - i), y: ara(bas.y, son.y, f - i) };
}

interface CarkDilimi {
  orta: number;
  genis: number;
}

function carkDilimleri(projeler: readonly HaritaProjesi[]): CarkDilimi[] {
  const toplam = projeler.reduce((t, proje) => t + proje.ajanlar.length + 1, 0);
  const kalan = TAU - projeler.length * DILIM_ARASI;
  let bas = 90 * RAD;
  return projeler.map((proje) => {
    const genis = (kalan * (proje.ajanlar.length + 1)) / toplam;
    const orta = bas - genis / 2;
    bas -= genis + DILIM_ARASI;
    return { orta, genis };
  });
}

/** What every agent's place depends on besides its own slice. */
interface Cerceve {
  merkez: Nokta;
  rx: number;
  ry: number;
  gobekR: number;
}

/** A line's shape while it opens: straight in the wheel, bent like a palm rib in the fan. */
function telCiz(cerceve: Cerceve, dugum: Nokta, aci: number, orta: number, kap: number): Nokta[] {
  const { merkez: C, gobekR } = cerceve;
  // The slice's own axes: v points outwards, w across.
  const v = { x: Math.cos(orta), y: -Math.sin(orta) };
  const w = { x: Math.sin(orta), y: Math.cos(orta) };
  const dx = dugum.x - C.x;
  const dy = dugum.y - C.y;
  const yana = dx * w.x + dy * w.y;
  const ileri = dx * v.x + dy * v.y;
  const uzanti = (y: number, i: number) => ({
    x: C.x + w.x * yana * y + v.x * ileri * i,
    y: C.y + w.y * yana * y + v.y * ileri * i,
  });
  const K1 = uzanti(0.55, 0.22);
  const K2 = uzanti(1, 0.5);
  const cikis = Math.hypot(K1.x - C.x, K1.y - C.y) || 1;
  const P0 = {
    x: C.x + ((K1.x - C.x) / cikis) * gobekR,
    y: C.y + ((K1.y - C.y) / cikis) * gobekR,
  };
  const duzBas = { x: C.x + gobekR * Math.cos(aci), y: C.y - gobekR * Math.sin(aci) };
  return Array.from({ length: TEL_PARCASI + 1 }, (_, m) => {
    const s = m / TEL_PARCASI;
    const t = 1 - s;
    const egri = (eksen: "x" | "y") =>
      t * t * t * P0[eksen] +
      3 * t * t * s * K1[eksen] +
      3 * t * s * s * K2[eksen] +
      s * s * s * dugum[eksen];
    return {
      x: ara(ara(duzBas.x, dugum.x, s), egri("x"), kap),
      y: ara(ara(duzBas.y, dugum.y, s), egri("y"), kap),
    };
  });
}

/** In the wheel every other agent sits farther out, so neighbours do not touch. */
const CARK_YARICAPI = [
  { dugum: 0.76, ikon: 0.5 },
  { dugum: 0.9, ikon: 0.6 },
] as const;
/** From six agents on the fan does the same. */
const SIK_YELPAZE = { sayi: 6, yaricap: 0.86 };

function ajanYeri(
  cerceve: Cerceve,
  dilim: Dilim,
  sira: number,
  sayi: number,
  kap: number,
): AjanYeri {
  const { merkez, rx, ry } = cerceve;
  const pay = ara((sira + 0.5) / sayi, sayi === 1 ? 0.5 : sira / (sayi - 1), kap);
  const aci = dilim.orta + dilim.genis / 2 - dilim.genis * pay;
  const cift = sira % 2 === 1;
  const cark = CARK_YARICAPI[cift ? 1 : 0];
  const yelpaze = sayi >= SIK_YELPAZE.sayi && cift ? SIK_YELPAZE.yaricap : 1;
  const yaricap = ara(cark.dugum, yelpaze, kap);
  const dugum = {
    x: merkez.x + rx * yaricap * Math.cos(aci),
    y: merkez.y - ry * yaricap * Math.sin(aci),
  };
  const tel = telCiz(cerceve, dugum, aci, dilim.orta, kap);
  const ikonPayi = ara((cark.ikon - 0.13) / (cark.dugum - 0.13), 0.44, kap);
  return { aci, alfa: dilim.alfa, kap, tel, dugum, ikon: telNoktasi(tel, ikonPayi) };
}

/** The names go in a column on each side of the wheel and keep their distance. */
function kunyeleriDiz(
  projeler: readonly HaritaProjesi[],
  cark: readonly CarkDilimi[],
  merkez: Nokta,
  R: number,
  yukseklik: number,
): Kunye[] {
  const UST = 88;
  const alt = yukseklik - 66;
  const adaylar = cark.flatMap((dilim, sira) => {
    const proje = projeler[sira];
    return proje
      ? [{ anahtar: proje.anahtar, sira, dilim, y: merkez.y - R * 1.24 * Math.sin(dilim.orta) }]
      : [];
  });
  return ([1, -1] as const).flatMap((taraf) => {
    const liste = adaylar
      .filter((aday) => Math.cos(aday.dilim.orta) >= 0 === (taraf === 1))
      .sort((a, b) => a.y - b.y);
    // Too many for the height: they move closer rather than out of the scene.
    const adim = Math.min(KUNYE_ADIMI, (alt - UST) / Math.max(1, liste.length - 1));
    let onceki = UST - adim;
    for (const aday of liste) {
      aday.y = Math.max(aday.y, onceki + adim);
      onceki = aday.y;
    }
    let sonraki = alt + adim;
    for (const aday of [...liste].reverse()) {
      aday.y = Math.min(aday.y, sonraki - adim);
      sonraki = aday.y;
    }
    return liste.map(({ anahtar, sira, dilim, y }) => {
      const dy = y - merkez.y;
      const yari = Math.sqrt(Math.max(0, R * R * 1.44 - dy * dy));
      const x = merkez.x + taraf * (Math.max(yari, R * 0.2) + 20);
      // The leader leaves the slice's outer arc where it is nearest to the name.
      const pay = Math.max(0, dilim.genis / 2 - 5 * RAD);
      const aci =
        dilim.orta + sinirla(aciFarki(Math.atan2(-dy, x - merkez.x), dilim.orta), -pay, pay);
      const cevrede = (oran: number) => ({
        x: merkez.x + R * oran * Math.cos(aci),
        y: merkez.y - R * oran * Math.sin(aci),
      });
      const cizgi = [cevrede(0.97), cevrede(1.16), { x: x - taraf * 6, y }];
      return { anahtar, dilim: sira, taraf, x, y, cizgi };
    });
  });
}

const BOS_GOBEK_R = 44;

function bosGeometri(alan: Alan): Geometri {
  const genislik = alan.w - alan.sag;
  return {
    e: 1,
    merkez: { x: genislik / 2, y: alan.h * 0.46 },
    rx: 0,
    ry: 0,
    carkR: 0,
    gobekR: BOS_GOBEK_R,
    genislik,
    dilimler: [],
    ajanlar: new Map(),
    kunyeler: [],
    kunyeAlfa: 0,
    devAd: null,
    egim: EGIM.yelpaze,
    odakSira: 0,
  };
}

/**
 * Where everything is at `tau`. One number decides the whole picture, so a
 * change of direction half way goes back along the same path.
 */
export function geometri(
  projeler: readonly HaritaProjesi[],
  odak: string | null,
  tau: number,
  alan: Alan,
): Geometri {
  const cark = carkDilimleri(projeler);
  const odakSira = Math.max(
    0,
    projeler.findIndex((proje) => proje.anahtar === odak),
  );
  const odakProje = projeler[odakSira];
  const odakDilim = cark[odakSira];
  if (!odakProje || !odakDilim) {
    return bosGeometri(alan);
  }
  const tek = projeler.length === 1;
  const e = tek ? 1 : yumusat(sinirla(tau, 0, 1));
  const genislik = alan.w - alan.sag;
  const carkR = Math.min(alan.h * 0.39, genislik * 0.25);
  const carkMerkezi = { x: genislik / 2, y: alan.h * 0.49 };
  const yelpazeGenis = (YELPAZE[Math.min(8, odakProje.ajanlar.length)] ?? 0) * RAD;
  const gobekY = alan.h - 124;
  const yelpazeRx = Math.min(
    genislik * 0.5,
    Math.min(genislik * 0.4, genislik / 2 - 132) /
      Math.max(0.3, Math.cos(90 * RAD - yelpazeGenis / 2)),
  );
  const cerceve: Cerceve = {
    merkez: { x: genislik / 2, y: ara(carkMerkezi.y, gobekY, e) },
    rx: ara(carkR, yelpazeRx, e),
    ry: ara(carkR, gobekY - 156, e),
    gobekR: ara(carkR * 0.13, 40, e),
  };
  const odakOrta = odakDilim.orta + e * aciFarki(90 * RAD, odakDilim.orta);
  const odakGenis = ara(odakDilim.genis, yelpazeGenis, e);

  const dilimler = projeler.map((proje, sira): Dilim => {
    const { orta, genis } = cark[sira] ?? odakDilim;
    const onayVar = proje.ajanlar.some((ajan) => ajan.durum === "izin");
    if (sira === odakSira) {
      return { anahtar: proje.anahtar, orta: odakOrta, genis: odakGenis, alfa: 1, onayVar };
    }
    const d = aciFarki(orta, odakDilim.orta);
    return {
      anahtar: proje.anahtar,
      orta: odakOrta + d + (Math.sign(d) * (odakGenis - odakDilim.genis)) / 2,
      genis: genis * (1 - 0.6 * e),
      alfa: sinirla(1 - 2.4 * e, 0, 1),
      onayVar,
    };
  });
  const ajanlar = new Map<string, AjanYeri>();
  projeler.forEach((proje, sira) => {
    const dilim = dilimler[sira];
    proje.ajanlar.forEach((ajan, j) => {
      if (dilim) {
        const kap = sira === odakSira ? e : 0;
        ajanlar.set(ajan.kimlik, ajanYeri(cerceve, dilim, j, proje.ajanlar.length, kap));
      }
    });
  });
  const kunyeler = tek ? [] : kunyeleriDiz(projeler, cark, carkMerkezi, carkR, alan.h);

  const boy = Math.min(156, (genislik * 0.6) / (Math.max(4, odakProje.ad.length) * HARF_ORANI));
  const adSon = { x: genislik / 2, y: gobekY - 62 - boy / 2 };
  const kunye = kunyeler.find((aday) => aday.dilim === odakSira);
  const adBas = kunye ? { x: kunye.x + kunye.taraf * 60, y: kunye.y } : adSon;
  return {
    ...cerceve,
    e,
    carkR,
    genislik,
    dilimler,
    ajanlar,
    kunyeler,
    kunyeAlfa: tek ? 0 : sinirla(1 - 3 * e, 0, 1),
    devAd: {
      metin: odakProje.ad,
      boy,
      x: ara(adBas.x, adSon.x, e),
      y: ara(adBas.y, adSon.y, e),
      olcek: tek ? 1 : ara(0.14, 1, e),
      alfa: tek ? 1 : sinirla((e - 0.12) / 0.5, 0, 1),
    },
    egim: ara(EGIM.cark, EGIM.yelpaze, e),
    odakSira,
  };
}

/** Turns a point of the plane, at a depth, into a point on the screen. */
export type Kamera = (nokta: Nokta, z?: number) => Izdusum;

/** The plane turns by the two angles around `eksen`; depth grows towards the viewer. */
export function kamera(egim: number, sapma: number, eksen: Nokta): Kamera {
  const [sinE, cosE] = [Math.sin(egim * RAD), Math.cos(egim * RAD)];
  const [sinS, cosS] = [Math.sin(sapma * RAD), Math.cos(sapma * RAD)];
  return ({ x, y }, z = 0) => {
    const dx = x - eksen.x;
    const dy = y - eksen.y;
    const d1 = -z * cosE - dy * sinE;
    const y1 = dy * cosE - z * sinE;
    const s = ODAK / (ODAK + d1 * cosS - dx * sinS);
    return { x: eksen.x + (dx * cosS + d1 * sinS) * s, y: eksen.y + y1 * s, s };
  };
}

export interface Yay {
  noktalar: Nokta[];
  alfa: number;
}

const YAY_PARCASI = 24;
/** Work that went both ways takes two arcs, one inside the other. */
const SARKMA = { gidis: 0.24, donus: 0.42 };

/** The arc of a handoff, sagging towards the hub; `null` when an end is not on the map. */
export function devirYayi(g: Geometri, kimden: string, kime: string): Yay | null {
  const [a, b] = [g.ajanlar.get(kimden), g.ajanlar.get(kime)];
  if (!a || !b) {
    return null;
  }
  const [A, B] = [a.dugum, b.dugum];
  const orta = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 };
  const uzunluk = Math.hypot(B.x - A.x, B.y - A.y) || 1;
  const dik = { x: -(B.y - A.y) / uzunluk, y: (B.x - A.x) / uzunluk };
  const gobege =
    dik.x * (g.merkez.x - orta.x) + dik.y * (g.merkez.y - orta.y) < 0 ? -uzunluk : uzunluk;
  const sarkma = gobege * (kimden < kime ? SARKMA.gidis : SARKMA.donus);
  const tepe = { x: orta.x + dik.x * sarkma, y: orta.y + dik.y * sarkma };
  const noktalar = Array.from({ length: YAY_PARCASI + 1 }, (_, m) => {
    // The arc stops short of both agents.
    const t = 0.07 + 0.86 * (m / YAY_PARCASI);
    const v = 1 - t;
    return {
      x: v * v * A.x + 2 * v * t * tepe.x + t * t * B.x,
      y: v * v * A.y + 2 * v * t * tepe.y + t * t * B.y,
    };
  });
  const acilma = sinirla((Math.min(a.kap, b.kap) - 0.6) / 0.4, 0, 1);
  return { noktalar, alfa: Math.min(a.alfa, b.alfa) * acilma };
}

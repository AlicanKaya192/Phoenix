import type { Devir } from "../ekip";
import type { AjanHali, OdaAjani } from "../odaDurumu";
import {
  type AjanYeri,
  ara,
  DERINLIK,
  devirYayi,
  type Geometri,
  type Izdusum,
  type Kamera,
  type Nokta,
  RAD,
  sinirla,
  TAU,
} from "./geometri";
import type { HaritaProjesi } from "./haritaVerisi";
import type { Renkler } from "./renkler";
import { dugumDerinligi } from "./yerlesim";

/** What one frame shows. */
export interface Resim {
  geometri: Geometri;
  kamera: Kamera;
  renkler: Renkler;
  projeler: readonly HaritaProjesi[];
  devirler: readonly Devir[];
  /** Each project's activity over the last hour, old to new, from 0 to 1. */
  yogunluk: ReadonlyMap<string, readonly number[]>;
  durduruldu: boolean;
  /** Nothing moves: what flows is drawn at rest, where it still says what it means. */
  duragan: boolean;
  zaman: number;
  secili: string | null;
  imlec: string | null;
  ustunde: Ustunde;
}

/** What the pointer is on. */
export interface Ustunde {
  ajan: string | null;
  proje: string | null;
  /** An agent's file: its session and the file's place in the list. */
  dosya: string | null;
}

/** What the pointer can meet in the drawn frame. */
export interface Hedefler {
  dugumler: Map<string, Nokta & { yaricap: number }>;
  dosyalar: (Nokta & { kimlik: string; yol: string })[];
}

type Ctx = CanvasRenderingContext2D;

interface Cizgi {
  renk: string;
  alfa: number;
  kalinlik?: number;
  kesik?: readonly number[];
}

function yolCiz(ctx: Ctx, noktalar: readonly Nokta[]): void {
  ctx.beginPath();
  for (const { x, y } of noktalar) {
    ctx.lineTo(x, y);
  }
}

function vur(ctx: Ctx, { renk, alfa, kalinlik = 1, kesik = [] }: Cizgi): void {
  ctx.globalAlpha = sinirla(alfa, 0, 1);
  ctx.strokeStyle = renk;
  ctx.lineWidth = kalinlik;
  ctx.setLineDash([...kesik]);
  ctx.stroke();
}

function doldur(ctx: Ctx, renk: string, alfa: number): void {
  ctx.globalAlpha = sinirla(alfa, 0, 1);
  ctx.fillStyle = renk;
  ctx.fill();
}

function daire(ctx: Ctx, { x, y }: Nokta, yaricap: number, bas = 0, son = TAU): void {
  ctx.beginPath();
  ctx.arc(x, y, yaricap, bas, son);
}

function noktalariSerp(ctx: Ctx, noktalar: readonly Nokta[], renk: string, alfa: number): void {
  const BOY = 1.6;
  ctx.globalAlpha = sinirla(alfa, 0, 1);
  ctx.fillStyle = renk;
  for (const { x, y } of noktalar) {
    ctx.fillRect(x - BOY / 2, y - BOY / 2, BOY, BOY);
  }
}

/** The point on the scene at a share of the radius and an angle. */
function cevrede({ geometri: g, kamera }: Resim, oran: number, aci: number, z = 0): Izdusum {
  return kamera(
    { x: g.merkez.x + g.rx * oran * Math.cos(aci), y: g.merkez.y - g.ry * oran * Math.sin(aci) },
    z,
  );
}

function yay(resim: Resim, oran: number, bas: number, son: number, z = 0): Izdusum[] {
  const adet = Math.max(2, Math.ceil(Math.abs(son - bas) / (3 * RAD)));
  return Array.from({ length: adet + 1 }, (_, i) =>
    cevrede(resim, oran, bas + ((son - bas) * i) / adet, z),
  );
}

/** Where along a drawn line a share of the way falls, and the points just behind it. */
function telde(noktalar: readonly Nokta[], pay: number, kuyruk: number) {
  const f = pay * (noktalar.length - 1);
  const n = Math.min(noktalar.length - 2, Math.floor(f));
  const [a, b] = [noktalar[n], noktalar[n + 1]];
  if (!a || !b) {
    return null;
  }
  const uc = { x: ara(a.x, b.x, f - n), y: ara(a.y, b.y, f - n) };
  return { uc, iz: [...noktalar.slice(Math.max(0, n - kuyruk), n + 1), uc] };
}

/** Draws one frame. Colour is never the only sign: every state has its own shape. */
export function resmiCiz(ctx: Ctx, resim: Resim): Hedefler {
  const hedefler: Hedefler = { dugumler: new Map(), dosyalar: [] };
  ctx.lineJoin = "round";
  if (resim.projeler.length > 0) {
    carkCiz(ctx, resim);
    yelpazeZeminiCiz(ctx, resim);
    resim.projeler
      .flatMap((proje) => proje.ajanlar)
      .forEach((ajan, sira) => {
        const yer = resim.geometri.ajanlar.get(ajan.kimlik);
        if (yer && yer.alfa > 0.01) {
          ajanCiz(ctx, resim, ajan, yer, sira, hedefler);
        }
      });
    for (const devir of resim.devirler) {
      devirCiz(ctx, resim, devir);
    }
  }
  gobekCiz(ctx, resim);
  ctx.globalAlpha = 1;
  ctx.setLineDash([]);
  return hedefler;
}

const KIMLIK_YAYI = 0.97;
/** The slice's inner arcs: how far out, how strong. */
const IC_YAYLAR = [
  [0.3, 0.42],
  [0.44, 0.26],
  [0.83, 0.4],
] as const;

function carkCiz(ctx: Ctx, resim: Resim): void {
  const { geometri: g, renkler: T, durduruldu, ustunde } = resim;
  const alfa = 1 - sinirla(g.e * 1.6, 0, 1);
  if (alfa <= 0.01) {
    return;
  }
  noktalariSerp(ctx, yay(resim, 0.66, 0, TAU), T.fg, 0.5 * alfa);
  yolCiz(ctx, yay(resim, 1.16, 0, TAU));
  vur(ctx, { renk: T.fg, alfa: 0.14 * alfa });
  g.dilimler.forEach((dilim, sira) => {
    const al = alfa * dilim.alfa;
    if (al <= 0.01) {
      return;
    }
    const bas = dilim.orta + dilim.genis / 2;
    const son = dilim.orta - dilim.genis / 2;
    for (const [oran, guc] of IC_YAYLAR) {
      yolCiz(ctx, yay(resim, oran, bas, son));
      vur(ctx, { renk: T.fg, alfa: guc * al });
    }
    // The outer arc is the project's own tone; one that waits for the user is the brightest.
    const secik = ustunde.proje === dilim.anahtar;
    const ton = dilim.onayVar ? T.accent : (T.kor[sira % T.kor.length] ?? T.accent);
    yolCiz(ctx, yay(resim, KIMLIK_YAYI, bas, son));
    vur(ctx, {
      renk: durduruldu ? T.muted : ton,
      alfa: (dilim.onayVar || secik ? 1 : 0.9) * al,
      kalinlik: dilim.onayVar ? 4 : secik ? 3.2 : 2.4,
    });
    for (const aci of [bas, son]) {
      yolCiz(ctx, [cevrede(resim, 0.3, aci), cevrede(resim, KIMLIK_YAYI, aci)]);
      vur(ctx, { renk: T.fg, alfa: 0.2 * al });
    }
    centikleriCiz(ctx, resim, dilim.anahtar, bas, son, al);
  });
  kilavuzlariCiz(ctx, resim);
}

/** Around a slice, the last hour's activity: the longer a tick, the busier that time. */
function centikleriCiz(
  ctx: Ctx,
  resim: Resim,
  anahtar: string,
  bas: number,
  son: number,
  alfa: number,
): void {
  const { renkler: T, durduruldu } = resim;
  const yogunluk = resim.yogunluk.get(anahtar) ?? [];
  const adet = Math.max(6, Math.round((bas - son) / (1.4 * RAD)));
  ctx.beginPath();
  for (let n = 0; n <= adet; n += 1) {
    const pay = n / adet;
    const aci = bas + (son - bas) * pay;
    const deger = yogunluk[Math.min(yogunluk.length - 1, Math.floor(pay * yogunluk.length))] ?? 0;
    const p = cevrede(resim, 1, aci);
    const q = cevrede(resim, 1.026 + 0.094 * deger, aci);
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(q.x, q.y);
  }
  vur(ctx, { renk: durduruldu ? T.muted : T.fg, alfa: 0.62 * alfa });
}

function kilavuzlariCiz(ctx: Ctx, resim: Resim): void {
  const { geometri: g, renkler: T, kamera, ustunde } = resim;
  if (g.kunyeAlfa <= 0.01) {
    return;
  }
  for (const kunye of g.kunyeler) {
    const vurgu = g.dilimler[kunye.dilim]?.onayVar || ustunde.proje === kunye.anahtar;
    const renk = vurgu ? T.accent : T.fg;
    const noktalar = kunye.cizgi.map((nokta) => kamera(nokta));
    yolCiz(ctx, noktalar);
    vur(ctx, { renk, alfa: (vurgu ? 0.95 : 0.5) * g.kunyeAlfa });
    if (noktalar[0]) {
      daire(ctx, noktalar[0], 2);
      doldur(ctx, renk, 0.8 * g.kunyeAlfa);
    }
  }
}

function yelpazeZeminiCiz(ctx: Ctx, resim: Resim): void {
  const { geometri: g, renkler: T } = resim;
  const alfa = sinirla((g.e - 0.5) / 0.5, 0, 1);
  const dilim = g.dilimler[g.odakSira];
  if (alfa <= 0.01 || !dilim) {
    return;
  }
  const PAY = 12 * RAD;
  const bas = dilim.orta + dilim.genis / 2 + PAY;
  const son = dilim.orta - dilim.genis / 2 - PAY;
  noktalariSerp(ctx, yay(resim, 1, bas, son, DERINLIK.yay / 2), T.fg, 0.3 * alfa);
  for (const oran of [0.36, 0.64]) {
    yolCiz(ctx, yay(resim, oran, bas, son, DERINLIK.yay));
    vur(ctx, { renk: T.fg, alfa: 0.12 * alfa });
  }
  const ADET = 120;
  ctx.beginPath();
  for (let n = 0; n <= ADET; n += 1) {
    const aci = bas + ((son - bas) * n) / ADET;
    const p = cevrede(resim, 1.09, aci, DERINLIK.yay * 1.6);
    const q = cevrede(resim, 1.09 + (n % 10 === 0 ? 0.03 : 0.012), aci, DERINLIK.yay * 1.6);
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(q.x, q.y);
  }
  vur(ctx, { renk: T.fg, alfa: 0.22 * alfa });
}

/** The ring round the hub: a part for each agent of the open project, or for each project. */
function gobekCiz(ctx: Ctx, resim: Resim): void {
  const { geometri: g, renkler: T, kamera, projeler, durduruldu } = resim;
  const merkez = kamera(g.merkez, 20);
  const R = g.gobekR * merkez.s;
  daire(ctx, merkez, R + 6 * merkez.s);
  doldur(ctx, T.surface, 1);
  if (projeler.length === 0) {
    daire(ctx, merkez, R);
    vur(ctx, { renk: T.muted, alfa: 0.8, kalinlik: 1.6, kesik: [3, 5] });
    for (const [oran, alfa] of [
      [2.4, 0.26],
      [4.2, 0.16],
    ] as const) {
      const adet = Math.round(oran * 26);
      const halka = Array.from({ length: adet }, (_, i) => {
        const aci = (i / adet) * TAU;
        return kamera(
          { x: g.merkez.x + R * oran * Math.cos(aci), y: g.merkez.y + R * oran * Math.sin(aci) },
          -40 * oran,
        );
      });
      noktalariSerp(ctx, halka, T.fg, alfa);
    }
    return;
  }
  const HAL_CIZGISI: Record<AjanHali, [renk: string, alfa: number]> = {
    calisiyor: [T.sicak, 1],
    izin: [T.accent, 1],
    sirada: [T.fg, 0.5],
    sessiz: [T.warn, 1],
    askida: [T.muted, 0.7],
    bosta: [T.muted, 0.7],
  };
  const yelpazede = g.e > 0.5;
  const parcalar = yelpazede
    ? (projeler[g.odakSira]?.ajanlar ?? []).map((ajan) => ({
        renk: HAL_CIZGISI[ajan.durum],
        onay: ajan.durum === "izin",
      }))
    : g.dilimler.map((dilim, sira) => ({
        renk: [dilim.onayVar ? T.accent : (T.kor[sira % T.kor.length] ?? T.accent), 1] as const,
        onay: dilim.onayVar,
      }));
  const bosluk = parcalar.length > 1 ? Math.min(0.16, (TAU / parcalar.length) * 0.4) : 0;
  parcalar.forEach(({ renk: [renk, alfa], onay }, i) => {
    const dilim = TAU / parcalar.length;
    const bas = -Math.PI / 2 + i * dilim;
    daire(ctx, merkez, R, bas + bosluk / 2, bas + dilim - bosluk / 2);
    vur(ctx, {
      renk: durduruldu ? T.muted : renk,
      alfa: durduruldu ? 0.7 : alfa,
      kalinlik: (onay ? 3.4 : 2.6) * merkez.s,
    });
  });
}

const GECIS_SURESI_SN = { yol: 2.4, tum: 4 };

/** On its way an ember runs along the arc; it rests at the receiver, or half way if it failed. */
function devirCiz(ctx: Ctx, resim: Resim, devir: Devir): void {
  const { geometri: g, renkler: T, kamera, zaman } = resim;
  const duragan = resim.duragan || resim.durduruldu;
  const egri = devirYayi(g, devir.kimden, devir.kime);
  if (!egri || egri.alfa <= 0.01) {
    return;
  }
  const { alfa } = egri;
  const noktalar = egri.noktalar.map((nokta) => kamera(nokta, DERINLIK.dugum));
  const renk = { yolda: T.fg, teslim: T.ok, hata: T.err }[devir.hal];
  yolCiz(ctx, noktalar);
  vur(ctx, { renk: T.surface, alfa, kalinlik: 5 });
  vur(ctx, {
    renk,
    alfa: (devir.hal === "yolda" ? 0.6 : 0.9) * alfa,
    kalinlik: 1.3,
    kesik: devir.hal === "teslim" ? [] : [5, 5],
  });
  const [uc, onceki] = [noktalar.at(-1), noktalar.at(-3)];
  if (uc && onceki) {
    const aci = Math.atan2(uc.y - onceki.y, uc.x - onceki.x);
    const kanat = (yon: number) => ({
      x: uc.x - 8 * Math.cos(aci + yon * 0.45),
      y: uc.y - 8 * Math.sin(aci + yon * 0.45),
    });
    yolCiz(ctx, [kanat(-1), uc, kanat(1)]);
    vur(ctx, { renk, alfa: 0.95 * alfa, kalinlik: 1.5 });
  }
  let pay = devir.hal === "teslim" ? 1 : 0.55;
  if (devir.hal === "yolda" && !duragan) {
    const gecen = (zaman % GECIS_SURESI_SN.tum) / GECIS_SURESI_SN.yol;
    if (gecen > 1) {
      return;
    }
    pay = 1 - (1 - gecen) ** 2;
  }
  const kor = telde(noktalar, pay, 5);
  if (!kor) {
    return;
  }
  if (devir.hal === "yolda") {
    yolCiz(ctx, kor.iz);
    vur(ctx, { renk: T.accent, alfa: 0.9 * alfa, kalinlik: 2.2 });
  }
  const { x, y } = kor.uc;
  const B = 5.5;
  yolCiz(ctx, [
    { x, y: y - B },
    { x: x + B * 0.8, y },
    { x, y: y + B },
    { x: x - B * 0.8, y },
  ]);
  ctx.closePath();
  const [dolgu, kenar] = {
    yolda: [T.sicak, T.accent],
    teslim: [T.ok, T.ok],
    hata: [T.surface, T.err],
  }[devir.hal] as [string, string];
  doldur(ctx, dolgu, alfa);
  vur(ctx, { renk: kenar, alfa, kalinlik: 1.3 });
}

function hatBicimi(durum: AjanHali, T: Renkler): Required<Cizgi> {
  switch (durum) {
    case "calisiyor":
      return { renk: T.fg, alfa: 0.74, kalinlik: 1.25, kesik: [] };
    case "izin":
      return { renk: T.accent, alfa: 1, kalinlik: 1.7, kesik: [] };
    case "sirada":
      return { renk: T.fg, alfa: 0.7, kalinlik: 1.15, kesik: [1.5, 4.5] };
    case "sessiz":
      return { renk: T.warn, alfa: 0.9, kalinlik: 1.2, kesik: [7, 4] };
    case "askida":
      return { renk: T.muted, alfa: 0.7, kalinlik: 1.15, kesik: [] };
    case "bosta":
      return { renk: T.muted, alfa: 0.85, kalinlik: 1.15, kesik: [4, 5] };
  }
}

function ajanCiz(
  ctx: Ctx,
  resim: Resim,
  ajan: OdaAjani,
  yer: AjanYeri,
  sira: number,
  hedefler: Hedefler,
): void {
  const { renkler: T, kamera } = resim;
  const one = dugumDerinligi(ajan, yer);
  const son = yer.tel.length - 1;
  const tel = yer.tel.map((nokta, i) => kamera(nokta, (one * i) / son));
  const uc = kamera(yer.dugum, one);
  const vurgulu = resim.secili ?? resim.imlec;
  // One agent chosen: the others step back.
  const alfa = (vurgulu === null || vurgulu === ajan.kimlik ? 1 : 0.32) * yer.alfa;

  const hat = hatBicimi(ajan.durum, T);
  ctx.lineCap = "round";
  if (yer.kap > 0.5) {
    // The line cuts a thin gap into the large name behind it.
    yolCiz(ctx, tel.slice(7));
    const golge = Math.min(1, (yer.kap - 0.5) * 2) * yer.alfa;
    vur(ctx, { renk: T.surface, alfa: golge, kalinlik: hat.kalinlik * uc.s + 4 });
  }
  yolCiz(ctx, tel);
  const uzaklik = sinirla(uc.s * uc.s, 0.5, 1);
  vur(ctx, { ...hat, alfa: hat.alfa * alfa * uzaklik, kalinlik: hat.kalinlik * uc.s });
  korlariCiz(ctx, resim, ajan, tel, sira, alfa, uc.s);
  if (yer.kap > 0.6) {
    dosyalariCiz(ctx, resim, ajan, uc, sinirla((yer.kap - 0.6) / 0.4, 0, 1) * alfa, hedefler);
  }
  const yaricap = ara(6.8, 9, yer.kap) * uc.s ** 1.5 * (ajan.durum === "izin" ? 1.3 : 1);
  dugumCiz(ctx, resim, ajan, uc, yaricap, alfa, sira);
  hedefler.dugumler.set(ajan.kimlik, { x: uc.x, y: uc.y, yaricap });
  ctx.lineCap = "butt";
}

/** Embers flow along a working agent's line; a suspended one's stand still. */
function korlariCiz(
  ctx: Ctx,
  { renkler: T, duragan, zaman }: Resim,
  ajan: OdaAjani,
  tel: readonly Nokta[],
  sira: number,
  alfa: number,
  s: number,
): void {
  const donuk = ajan.durum === "askida" && ajan.turBasladiMs !== null;
  if (ajan.durum !== "calisiyor" && !donuk) {
    return;
  }
  const akis = donuk || duragan ? 0.37 : zaman * 0.16;
  for (let i = 0; i < 3; i += 1) {
    const pay = (akis + i / 3 + sira * 0.137) % 1;
    const kor = telde(tel, pay, 2);
    if (kor) {
      const parlaklik = Math.sin(pay * Math.PI);
      yolCiz(ctx, kor.iz);
      vur(ctx, {
        renk: donuk ? T.muted : T.accent,
        alfa: 0.55 * alfa * parlaklik,
        kalinlik: 1.6 * s,
      });
      daire(ctx, kor.uc, 1.9 * s);
      doldur(ctx, donuk ? T.muted : T.sicak, alfa * Math.min(1, parlaklik * 1.6));
    }
  }
}

/** The files an agent named last, as twigs at its end; the pointer brings up their names. */
function dosyalariCiz(
  ctx: Ctx,
  { renkler: T, ustunde }: Resim,
  ajan: OdaAjani,
  uc: Izdusum,
  alfa: number,
  hedefler: Hedefler,
): void {
  const KATLAR = [
    { aci: 6 * RAD, boy: 56 },
    { aci: -17 * RAD, boy: 42 },
    { aci: -38 * RAD, boy: 30 },
  ];
  ajan.dosyalar.forEach((dosya, i) => {
    const kat = KATLAR[Math.floor(i / 2)];
    if (!kat) {
      return;
    }
    const yon = i % 2 ? -1 : 1;
    const boy = kat.boy * uc.s;
    const nokta = {
      x: uc.x + yon * Math.cos(kat.aci) * boy,
      y: uc.y - Math.sin(kat.aci) * boy,
    };
    ctx.beginPath();
    ctx.moveTo(uc.x + yon * 12 * uc.s, uc.y);
    ctx.quadraticCurveTo(
      uc.x + yon * boy * 0.55,
      uc.y - Math.sin(kat.aci) * boy * 0.2,
      nokta.x,
      nokta.y,
    );
    vur(ctx, { renk: T.fg, alfa: 0.42 * alfa });
    const kimlik = `${ajan.kimlik}:${i}`;
    const secik = ustunde.dosya === kimlik;
    daire(ctx, nokta, (secik ? 3.4 : 2.1) * uc.s);
    const surende = i === 0 && ajan.durum === "calisiyor";
    doldur(ctx, surende ? T.accent : T.fg, (surende || secik ? 1 : 0.6) * alfa);
    hedefler.dosyalar.push({ kimlik, yol: dosya.yol, ...nokta });
  });
}

function dugumCiz(
  ctx: Ctx,
  resim: Resim,
  ajan: OdaAjani,
  uc: Izdusum,
  R: number,
  alfa: number,
  sira: number,
): void {
  const { renkler: T, duragan, zaman } = resim;
  daire(ctx, uc, R + 3);
  doldur(ctx, T.surface, 1);
  if (ajan.durum === "izin") {
    daire(ctx, uc, R);
    doldur(ctx, T.accent, alfa);
    // The agent's own colour stays readable on the bright disc inside a dark ring.
    daire(ctx, uc, R * 0.5);
    doldur(ctx, T.accentFg, alfa);
    daire(ctx, uc, R * 0.3);
    doldur(ctx, T.ajan[ajan.ajan], alfa);
    const nabiz = duragan ? 0.4 : (zaman / 2.2) % 1;
    daire(ctx, uc, R + 3 + 9 * nabiz);
    vur(ctx, { renk: T.accent, alfa: 0.8 * (1 - nabiz) * alfa, kalinlik: 1.2 });
    daire(ctx, uc, R + 3);
    vur(ctx, { renk: T.accent, alfa });
  } else {
    const KESIK: Partial<Record<AjanHali, number[]>> = { sirada: [1.6, 3], bosta: [4, 3.4] };
    const renk = { calisiyor: T.fg, sessiz: T.warn }[ajan.durum as string] ?? T.muted;
    daire(ctx, uc, R);
    vur(ctx, { renk, alfa, kalinlik: 1.7, kesik: KESIK[ajan.durum] });
    daire(ctx, uc, R * 0.36);
    doldur(ctx, T.ajan[ajan.ajan], (ajan.durum === "bosta" ? 0.8 : 1) * alfa);
  }
  if (ajan.durum === "askida") {
    duraklatmaIsareti(ctx, uc, R, T, alfa);
  } else if (ajan.durum === "calisiyor") {
    const donus = duragan ? 0.6 : zaman * 0.5 + sira;
    for (let i = 0; i < 3; i += 1) {
      const bas = donus + (i * TAU) / 3;
      daire(ctx, uc, R + 4.5, bas, bas + 1.25);
      vur(ctx, { renk: T.accent, alfa: 0.9 * alfa, kalinlik: 1.3 });
    }
  } else if (ajan.durum === "sessiz") {
    uyariIsareti(ctx, { x: uc.x + R + 7, y: uc.y - R - 5 }, T, alfa);
  }
  if (resim.secili === ajan.kimlik || resim.imlec === ajan.kimlik) {
    daire(ctx, uc, R + 8.5);
    vur(ctx, {
      renk: resim.imlec === ajan.kimlik ? T.accent : T.fg,
      alfa: 1,
      kalinlik: 1.6,
    });
  } else if (resim.ustunde.ajan === ajan.kimlik) {
    daire(ctx, uc, R + 8.5);
    vur(ctx, { renk: T.fg, alfa: 0.5 });
  }
}

/** Two bars beside the agent's dot, so its colour stays in sight. */
function duraklatmaIsareti(ctx: Ctx, uc: Nokta, R: number, T: Renkler, alfa: number): void {
  for (const yon of [-1, 1]) {
    yolCiz(ctx, [
      { x: uc.x + yon * R * 0.64, y: uc.y - R * 0.42 },
      { x: uc.x + yon * R * 0.64, y: uc.y + R * 0.42 },
    ]);
    vur(ctx, { renk: T.muted, alfa, kalinlik: 1.5 });
  }
}

function uyariIsareti(ctx: Ctx, { x, y }: Nokta, T: Renkler, alfa: number): void {
  const B = 6.5;
  yolCiz(ctx, [
    { x, y: y - B },
    { x: x + B, y: y + B * 0.8 },
    { x: x - B, y: y + B * 0.8 },
  ]);
  ctx.closePath();
  doldur(ctx, T.surface, 1);
  vur(ctx, { renk: T.warn, alfa, kalinlik: 1.4 });
  yolCiz(ctx, [
    { x, y: y - 2 },
    { x, y: y + 1.8 },
  ]);
  vur(ctx, { renk: T.warn, alfa, kalinlik: 1.4 });
  daire(ctx, { x, y: y + 3.6 }, 0.7);
  doldur(ctx, T.warn, alfa);
}

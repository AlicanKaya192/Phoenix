import { sinirla, TAU } from "../../oda/harita/geometri";
import type { Gorunum, Izdusum, Kamera } from "./kamera";
import { korRenk, type Renk, type VaultRenkleri } from "./renkler";
import type { HaritaVerisi } from "./veri";
import { sahteRastgele, type Yerlesim, yerlestir } from "./yerlesim";

/*
 * The numbers the graphics card draws from. Every grain is one row: its place,
 * colour, size, phase, warmth and group, the middle its group turns around, and
 * how strongly it is drawn.
 */

/** How many numbers stand for one grain, and for one end of a line. */
export const TANE_BOYU = 13;
export const UC_BOYU = 7;
export const DEMET_BOYU = 10;
const GUC = 12;

const EN_COK_DEMET = 300;
const EN_COK_KIVILCIM = 180;
const kesir = (x: number) => x - Math.floor(x);

/** How strongly a grain is drawn: above 1 it also grows. */
export const VURGU = { kume: 0.3, tam: 1, komsu: 2, secili: 3 };

export interface Zemin {
  cizgiler: Float32Array;
  toz: Float32Array;
}

interface Kivilcim {
  not: number;
  faz: number;
  hiz: number;
}

export class Taneler {
  readonly veri: HaritaVerisi;
  readonly #renkler: VaultRenkleri;
  readonly #yerlesimler = new Map<Gorunum, Yerlesim>();
  readonly #hedefler = new Map<Gorunum, Float32Array>();
  /** The note each fine grain belongs to, and where it is from there. */
  readonly #sahip: number[] = [];
  readonly #sapma: number[] = [];
  readonly #kivilcimlar: Kivilcim[] = [];
  readonly #demet: number[] = [];
  readonly #boy: number;
  /** The notes first, then the fine grains around them. */
  readonly notlar: Float32Array;
  readonly kivilcimlar: Float32Array;
  readonly demet: Float32Array;

  constructor(veri: HaritaVerisi, gorunum: Gorunum, renkler: VaultRenkleri) {
    this.veri = veri;
    this.#renkler = renkler;
    const sayi = veri.yollar.length;
    this.#boy = sinirla(1.9 * (600 / Math.max(sayi, 1)) ** 0.3, 1.1, 3.9);
    this.#taneleriDagit(sayi);
    this.notlar = new Float32Array(Math.max(1, this.sayi) * TANE_BOYU);
    this.#kivilcimlariSec(sayi);
    this.kivilcimlar = new Float32Array(Math.max(1, this.#kivilcimlar.length) * TANE_BOYU);
    this.#demetiSec();
    this.#notlariYaz(gorunum);
    this.demet = this.#demetiYaz();
  }

  /** Every grain, the notes among them. */
  get sayi(): number {
    return this.veri.yollar.length + this.#sahip.length;
  }

  get kivilcimSayisi(): number {
    return this.#kivilcimlar.length;
  }

  get demetSayisi(): number {
    return this.#demet.length;
  }

  yerlesim(gorunum: Gorunum): Yerlesim {
    const bilinen = this.#yerlesimler.get(gorunum);
    if (bilinen) {
      return bilinen;
    }
    const yeni = yerlestir(this.veri, gorunum);
    this.#yerlesimler.set(gorunum, yeni);
    return yeni;
  }

  #taneleriDagit(sayi: number): void {
    const rastgele = sahteRastgele(4242 + sayi);
    const kat = sayi > 1500 ? 0.22 : sayi <= 100 ? 1.8 : 1;
    for (let not = 0; not < sayi; not++) {
      const bag = this.veri.baglar[not]?.length ?? 0;
      const adet = Math.round((5 + Math.min(44, 4 * bag)) * kat);
      const yay = 0.13 + 0.022 * Math.min(20, bag);
      const sapma = () => (rastgele() + rastgele() + rastgele() - 1.5) * yay;
      for (let i = 0; i < adet; i++) {
        this.#sahip.push(not);
        this.#sapma.push(sapma(), sapma(), sapma());
      }
    }
  }

  /** Sparks rise only from the notes that changed today. */
  #kivilcimlariSec(sayi: number): void {
    for (let not = 0; not < sayi && this.#kivilcimlar.length < EN_COK_KIVILCIM; not++) {
      if (this.veri.gun[not] === 0) {
        for (const i of [0, 1, 2]) {
          this.#kivilcimlar.push({
            not,
            faz: kesir(not * 0.377 + i * 0.37),
            hiz: 0.16 + 0.09 * kesir(not * 0.173 + i * 0.21),
          });
        }
      }
    }
  }

  /** The links from the group in the middle to the others, thinned out evenly. */
  #demetiSec(): void {
    const { veri } = this;
    const hepsi = (veri.kumeler[0]?.notlar ?? []).flatMap((not) =>
      (veri.baglar[not] ?? [])
        .filter((oteki) => veri.kume[oteki] !== 0)
        .map((oteki) => [not, oteki]),
    );
    const adet = Math.min(EN_COK_DEMET, hepsi.length);
    for (let i = 0; i < adet; i++) {
      this.#demet.push(...(hepsi[Math.floor((i * hepsi.length) / adet)] ?? []));
    }
  }

  notu(tane: number): number {
    const sayi = this.veri.yollar.length;
    return tane < sayi ? tane : (this.#sahip[tane - sayi] ?? 0);
  }

  ton(not: number): Renk {
    return this.#renkler.tonlar[(this.veri.kume[not] ?? 0) % this.#renkler.tonlar.length] as Renk;
  }

  /** How large a note is drawn. */
  boy(not: number): number {
    const bag = Math.min(1, (this.veri.baglar[not]?.length ?? 0) / this.veri.enCokBag);
    return this.#boy * (1.15 + 0.7 * (this.veri.isi[not] ?? 0) ** 0.7 + 1.2 * bag);
  }

  #notlariYaz(gorunum: Gorunum): void {
    const { veri, notlar } = this;
    const { isil, acik, kul, zemin } = this.#renkler;
    const sayi = veri.yollar.length;
    const yogunluk = sinirla(Math.sqrt(13_000 / Math.max(1, this.sayi)), 0.5, 1);
    const merkezler = this.yerlesim("kume").kumeler;
    for (let tane = 0; tane < this.sayi; tane++) {
      const not = this.notu(tane);
      const ince = tane >= sayi;
      const isi = veri.isi[not] ?? 0;
      const taban = ince ? 0.25 : 0.5;
      const renk =
        ince && acik
          ? korRenk(zemin, this.ton(not), 0.6)
          : korRenk(kul, this.ton(not), taban + (1 - taban) * isi ** 0.55);
      const guc = ince && !acik ? 0.62 * (isil ? yogunluk : 1) : 1;
      const merkez = merkezler[veri.kume[not] ?? 0];
      notlar.set(
        [
          ...renk.map((kanal) => kanal * guc),
          ince ? this.#boy * (0.5 + 0.3 * kesir(tane * 0.377)) : this.boy(not),
          kesir(not * 0.377 + (ince ? tane * 0.173 : 0)),
          ince ? isi * 0.4 : 0.25 + 0.75 * isi,
          veri.kume[not] ?? 0,
          merkez?.x ?? 0,
          merkez?.z ?? 0,
          1,
        ],
        tane * TANE_BOYU + 3,
      );
    }
    this.yerlereKoy(this.hedef(gorunum));
  }

  /** Where every grain belongs in a view: the note's place, and the cloud around it. */
  hedef(gorunum: Gorunum): Float32Array {
    const bilinen = this.#hedefler.get(gorunum);
    if (bilinen) {
      return bilinen;
    }
    const yer = this.yerlesim(gorunum);
    const hedef = new Float32Array(Math.max(1, this.sayi) * 3);
    const sayi = this.veri.yollar.length;
    hedef.set(yer.yerler);
    for (let tane = sayi; tane < this.sayi; tane++) {
      const not = this.notu(tane) * 3;
      const s = (tane - sayi) * 3;
      const sap = (eksen: number) => (this.#sapma[s + eksen] ?? 0) * yer.taneYayi;
      hedef[tane * 3] = (yer.yerler[not] ?? 0) + sap(0);
      hedef[tane * 3 + 1] = Math.max(0, (yer.yerler[not + 1] ?? 0) + sap(1) * yer.tanecikYassiligi);
      hedef[tane * 3 + 2] = (yer.yerler[not + 2] ?? 0) + sap(2);
    }
    this.#hedefler.set(gorunum, hedef);
    return hedef;
  }

  yerlereKoy(yerler: Float32Array): void {
    for (let tane = 0; tane < this.sayi; tane++) {
      const s = tane * TANE_BOYU;
      this.notlar[s] = yerler[tane * 3] ?? 0;
      this.notlar[s + 1] = yerler[tane * 3 + 1] ?? 0;
      this.notlar[s + 2] = yerler[tane * 3 + 2] ?? 0;
    }
  }

  /** The way from one view to another; the groups leave one after the other, in an arc. */
  aradaKoy(bas: Float32Array, son: Float32Array, gecis: number, yay: number): void {
    const n = this.notlar;
    const kumeSayisi = Math.max(1, this.veri.kumeler.length);
    for (let tane = 0; tane < this.sayi; tane++) {
      const s = tane * TANE_BOYU;
      const faz = n[s + 7] ?? 0;
      const sira = (0.62 * (n[s + 9] ?? 0)) / kumeSayisi + 0.38 * faz;
      const e = yumusat(sinirla(gecis * 1.8 - sira * 0.8, 0, 1));
      for (const eksen of [0, 1, 2]) {
        const a = bas[tane * 3 + eksen] ?? 0;
        n[s + eksen] = a + ((son[tane * 3 + eksen] ?? 0) - a) * e;
      }
      n[s + 1] = (n[s + 1] ?? 0) + Math.sin(e * Math.PI) * yay * (0.4 + faz);
    }
  }

  /** Every grain where it is seen now, with the groups turned as far as they are. */
  simdikiYerler(donme: number): Float32Array {
    const yerler = new Float32Array(Math.max(1, this.sayi) * 3);
    for (let tane = 0; tane < this.sayi; tane++) {
      yerler.set(this.yer(tane, donme), tane * 3);
    }
    return yerler;
  }

  /** The shader turns each group around its own middle; this is the same for one grain. */
  yer(tane: number, donme: number): [number, number, number] {
    const n = this.notlar;
    const s = tane * TANE_BOYU;
    const [x, y, z] = [n[s] ?? 0, n[s + 1] ?? 0, n[s + 2] ?? 0];
    if (donme === 0) {
      return [x, y, z];
    }
    const [mx, mz] = [n[s + 10] ?? 0, n[s + 11] ?? 0];
    const aci = donme * (0.7 + 0.6 * kesir((n[s + 9] ?? 0) * 0.618));
    const [c, si] = [Math.cos(aci), Math.sin(aci)];
    return [mx + c * (x - mx) - si * (z - mz), y, mz + si * (x - mx) + c * (z - mz)];
  }

  ekranda(not: number, donme: number, kamera: Kamera): Izdusum {
    return kamera.gor(...this.yer(not, donme));
  }

  /** The strength of every grain, by what is chosen, looked for or looked into. */
  vurgula(guc: (not: number, ince: boolean) => number): void {
    const sayi = this.veri.yollar.length;
    for (let tane = 0; tane < this.sayi; tane++) {
      this.notlar[tane * TANE_BOYU + GUC] = guc(this.notu(tane), tane >= sayi);
    }
  }

  gucu(not: number): number {
    return this.notlar[not * TANE_BOYU + GUC] ?? 0;
  }

  kivilcimlariYaz(zaman: number, donme: number, uzaklik: number): void {
    const { isil } = this.#renkler;
    this.#kivilcimlar.forEach(({ not, faz, hiz }, sira) => {
      const yol = kesir(zaman * hiz + faz);
      const [x, y, z] = this.yer(not, donme);
      const [kx, kz] = [
        x + Math.sin(yol * 6.3 + faz * 9) * uzaklik * 0.006,
        z + Math.cos(yol * 5.1 + faz * 7) * uzaklik * 0.006,
      ];
      this.kivilcimlar.set(
        [
          kx,
          y + yol * uzaklik * (0.035 + 0.03 * faz),
          kz,
          ...this.ton(not),
          this.#boy * 0.7,
          faz,
          isil ? 1 : 0.5,
          0,
          kx,
          kz,
          (1 - yol) * Math.min(1, yol * 8) * Math.min(1, this.gucu(not)),
        ],
        sira * TANE_BOYU,
      );
    });
  }

  #demetiYaz(): Float32Array {
    const { isil, isin } = this.#renkler;
    const alfa = isil ? 0.07 : 0.1;
    const yer = this.yerlesim("kume");
    const demet = new Float32Array(Math.max(1, this.#demet.length) * DEMET_BOYU);
    this.#demet.forEach((not, sira) => {
      const kume = this.veri.kume[not] ?? 0;
      const merkez = yer.kumeler[kume];
      const ikinci = sira % 2 === 1;
      demet.set(yer.yerler.subarray(not * 3, not * 3 + 3), sira * DEMET_BOYU);
      demet.set(
        [
          ...(ikinci ? this.ton(not) : isin),
          ikinci ? alfa * 0.5 : alfa,
          merkez?.x ?? 0,
          merkez?.z ?? 0,
          kume,
        ],
        sira * DEMET_BOYU + 3,
      );
    });
    return demet;
  }

  /** The ground of one view, which never changes. */
  zemin(gorunum: Gorunum): Zemin {
    const { isil, cizgi, kul, tonlar } = this.#renkler;
    const yer = this.yerlesim(gorunum);
    const kat = isil ? 0.5 : 0.62;
    const cizgiler = new Float32Array(Math.max(1, yer.cizgiler.length * 2) * UC_BOYU);
    yer.cizgiler.forEach(({ bas, son, alfa, ton }, sira) => {
      const renk = ton === null ? cizgi : (tonlar[ton % tonlar.length] ?? cizgi);
      const ek = [...renk, alfa * kat];
      cizgiler.set([...bas, ...ek, ...son, ...ek], sira * 2 * UC_BOYU);
    });
    const toz = new Float32Array(Math.max(1, yer.toz.length) * TANE_BOYU);
    yer.toz.forEach(({ yer: [x, y, z], boy }, sira) => {
      const uzak = 1 - Math.sqrt(Math.hypot(x, z) / (yer.yaricap * 2.7));
      const guc = (isil ? 0.5 : 0.6) * Math.max(0.15, uzak);
      toz.set([x, y, z, ...kul, 1.1 * boy, kesir(sira * 0.37), 0, 0, x, z, guc], sira * TANE_BOYU);
    });
    return { cizgiler, toz };
  }

  /** The wire ball in the ring's middle, turned by `zaman`. */
  kure(zaman: number, alfa: number): Float32Array {
    const kure = this.yerlesim("halka").kure;
    if (!kure || alfa < 0.01) {
      return new Float32Array(0);
    }
    const { isin, vurgu } = this.#renkler;
    const PARCA = 28;
    const EGIK = 0.38;
    const nokta = (enlem: number, boylam: number) => {
      const yon = boylam + zaman * 0.22;
      const x = Math.cos(enlem) * Math.sin(yon);
      const y = Math.sin(enlem);
      const z = Math.cos(enlem) * Math.cos(yon);
      const y2 = y * Math.cos(EGIK) - z * Math.sin(EGIK);
      const z2 = y * Math.sin(EGIK) + z * Math.cos(EGIK);
      return [x * kure.yaricap, kure.y + y2 * kure.yaricap, z2 * kure.yaricap];
    };
    const sayilar: number[] = [];
    const tel = (a: number[], b: number[], guc: number) => {
      const renk = [...(guc > 0.9 ? isin : vurgu), alfa * guc];
      sayilar.push(...a, ...renk, ...b, ...renk);
    };
    for (let j = 0; j < PARCA; j++) {
      const [bas, son] = [j / PARCA, (j + 1) / PARCA];
      for (let i = 0; i < 7; i++) {
        const boylam = (i / 7) * TAU;
        tel(nokta((bas - 0.5) * Math.PI, boylam), nokta((son - 0.5) * Math.PI, boylam), 0.7);
      }
      for (let i = 0; i < 5; i++) {
        const enlem = (i - 2) * 0.5;
        tel(nokta(enlem, bas * TAU), nokta(enlem, son * TAU), i === 2 ? 1 : 0.6);
      }
    }
    return Float32Array.from(sayilar);
  }
}

export const yumusat = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

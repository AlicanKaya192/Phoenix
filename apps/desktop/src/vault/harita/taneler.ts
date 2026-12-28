import { sinirla } from "../../oda/harita/geometri";
import type { Izdusum, Kamera, Uclu } from "./kamera";
import { korRenk, type Renk, type VaultRenkleri } from "./renkler";
import type { HaritaVerisi } from "./veri";
import { sahteRastgele, type Yerlesim, yerlestir } from "./yerlesim";

/*
 * The numbers the graphics card draws from. Every grain is one row: its place,
 * colour, size, phase and warmth, and how strongly it is drawn.
 */

/** How many numbers stand for one grain, and for one end of a line. */
export const TANE_BOYU = 10;
export const UC_BOYU = 7;
const GUC = 9;
/** The grains around a note lie flatter than they are wide. */
const YASSILIK = 0.35;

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
  readonly yerlesim: Yerlesim;
  /** The note each fine grain belongs to, and where it is from there. */
  readonly #sahip: number[] = [];
  readonly #sapma: number[] = [];
  readonly #kivilcimlar: Kivilcim[] = [];
  readonly #boy: number;
  /** The notes first, then the fine grains around them. */
  readonly notlar: Float32Array;
  readonly kivilcimlar: Float32Array;

  constructor(veri: HaritaVerisi, renkler: VaultRenkleri) {
    this.veri = veri;
    this.yerlesim = yerlestir(veri);
    this.#renkler = renkler;
    const sayi = veri.yollar.length;
    this.#boy = sinirla(1.9 * (600 / Math.max(sayi, 1)) ** 0.3, 1.1, 3.9);
    this.#taneleriDagit(sayi);
    this.notlar = new Float32Array(Math.max(1, this.sayi) * TANE_BOYU);
    this.#kivilcimlariSec(sayi);
    this.kivilcimlar = new Float32Array(Math.max(1, this.#kivilcimlar.length) * TANE_BOYU);
    this.#notlariYaz();
  }

  /** Every grain, the notes among them. */
  get sayi(): number {
    return this.veri.yollar.length + this.#sahip.length;
  }

  get kivilcimSayisi(): number {
    return this.#kivilcimlar.length;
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

  #notlariYaz(): void {
    const { veri, notlar } = this;
    const { isil, acik, kul, zemin } = this.#renkler;
    const sayi = veri.yollar.length;
    const yogunluk = sinirla(Math.sqrt(13_000 / Math.max(1, this.sayi)), 0.5, 1);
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
      notlar.set(
        [
          ...renk.map((kanal) => kanal * guc),
          ince ? this.#boy * (0.5 + 0.3 * kesir(tane * 0.377)) : this.boy(not),
          kesir(not * 0.377 + (ince ? tane * 0.173 : 0)),
          ince ? isi * 0.4 : 0.25 + 0.75 * isi,
          1,
        ],
        tane * TANE_BOYU + 3,
      );
    }
    this.#yerlereKoy();
  }

  /** The note's place, and the cloud around it. */
  #yerlereKoy(): void {
    const { yerler, taneYayi } = this.yerlesim;
    const sayi = this.veri.yollar.length;
    for (let tane = 0; tane < this.sayi; tane++) {
      const not = this.notu(tane) * 3;
      const s = (tane - sayi) * 3;
      const sap = (eksen: number) => (tane < sayi ? 0 : (this.#sapma[s + eksen] ?? 0) * taneYayi);
      this.notlar.set(
        [
          (yerler[not] ?? 0) + sap(0),
          Math.max(0, (yerler[not + 1] ?? 0) + sap(1) * YASSILIK),
          (yerler[not + 2] ?? 0) + sap(2),
        ],
        tane * TANE_BOYU,
      );
    }
  }

  yer(not: number): Uclu {
    const { yerler } = this.yerlesim;
    return [yerler[not * 3] ?? 0, yerler[not * 3 + 1] ?? 0, yerler[not * 3 + 2] ?? 0];
  }

  ekranda(not: number, kamera: Kamera): Izdusum {
    return kamera.gor(...this.yer(not));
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

  kivilcimlariYaz(zaman: number, uzaklik: number): void {
    const { isil } = this.#renkler;
    this.#kivilcimlar.forEach(({ not, faz, hiz }, sira) => {
      const yol = kesir(zaman * hiz + faz);
      const [x, y, z] = this.yer(not);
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
          (1 - yol) * Math.min(1, yol * 8) * Math.min(1, this.gucu(not)),
        ],
        sira * TANE_BOYU,
      );
    });
  }

  /** The ground, which never changes. */
  zemin(): Zemin {
    const { isil, cizgi, kul } = this.#renkler;
    const yer = this.yerlesim;
    const kat = isil ? 0.5 : 0.62;
    const cizgiler = new Float32Array(Math.max(1, yer.cizgiler.length * 2) * UC_BOYU);
    yer.cizgiler.forEach(({ bas, son, alfa }, sira) => {
      const ek = [...cizgi, alfa * kat];
      cizgiler.set([...bas, ...ek, ...son, ...ek], sira * 2 * UC_BOYU);
    });
    const toz = new Float32Array(Math.max(1, yer.toz.length) * TANE_BOYU);
    yer.toz.forEach(({ yer: [x, y, z], boy }, sira) => {
      const uzak = 1 - Math.sqrt(Math.hypot(x, z) / (yer.yaricap * 2.7));
      const guc = (isil ? 0.5 : 0.6) * Math.max(0.15, uzak);
      toz.set([x, y, z, ...kul, 1.1 * boy, kesir(sira * 0.37), 0, guc], sira * TANE_BOYU);
    });
    return { cizgiler, toz };
  }
}

export const yumusat = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

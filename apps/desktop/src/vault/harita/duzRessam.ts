import { ara } from "../../oda/harita/geometri";
import { dagit, kesir, nabiz, salin } from "./canlilik";
import { Isiklar } from "./isik";
import type { Balon } from "./paket";
import { korRenk, type Renk, type VaultRenkleri, yazili } from "./renkler";
import { daire, dogru, type Nokta } from "./sayfa";

const KOPRUDE_AKIM = 3;
const KOZ_SAYISI = 44;

/** What the picture of this moment depends on, besides what is in it. */
export interface An {
  /** The seconds the scene has been moving. */
  zaman: number;
  /** Motion is off. */
  durur: boolean;
  boyut: { w: number; h: number };
  /** The colour of the page. */
  zemin: string;
}

export interface Kopru {
  bas: Nokta;
  /** What it is bent towards. */
  orta: Nokta;
  son: Nokta;
}

/** On the page: from the edge of one balloon to the edge of the other, bent a little. */
export function kopruYolu(bir: Balon, oteki: Balon, sayfada: (nokta: Nokta) => Nokta): Kopru {
  const [dx, dy] = [oteki.x - bir.x, oteki.y - bir.y];
  const uzak = Math.hypot(dx, dy) || 1;
  const kenar = (b: Balon, yon: number) =>
    sayfada({ x: b.x + ((yon * dx) / uzak) * b.r, y: b.y + ((yon * dy) / uzak) * b.r });
  return {
    bas: kenar(bir, 1),
    orta: sayfada({
      x: (bir.x + oteki.x) / 2 - dy * 0.1,
      y: (bir.y + oteki.y) / 2 + dx * 0.1,
    }),
    son: kenar(oteki, -1),
  };
}

/** Draws the parts of the flat views; where they are and which of them, the scene knows. */
export class DuzRessam {
  readonly #ctx: CanvasRenderingContext2D;
  readonly #renkler: VaultRenkleri;
  readonly #isiklar: Isiklar;
  #an: An = { zaman: 0, durur: true, boyut: { w: 0, h: 0 }, zemin: "Canvas" };

  constructor(ctx: CanvasRenderingContext2D, renkler: VaultRenkleri) {
    this.#ctx = ctx;
    this.#renkler = renkler;
    this.#isiklar = new Isiklar(renkler);
  }

  basla(an: An): void {
    this.#an = an;
  }

  ton(kume: number): Renk {
    const { tonlar } = this.#renkler;
    return tonlar[kume % tonlar.length] as Renk;
  }

  /** A note: whatever changed of late glows the most, and none of them all the time. */
  not(sira: number, yer: Nokta, boy: number, renk: Renk, isi: number, alfa: number): void {
    if (alfa === 1) {
      const parlama = this.#an.durur ? 0.6 : nabiz(this.#an.zaman, sira);
      const guc = (this.#renkler.acik ? 0.3 : 0.4) + 0.6 * isi * parlama;
      this.#isiklar.hale(this.#ctx, renk, yer, boy * 2.6 + 3, Math.min(1, guc));
    }
    this.#isiklar.tane(this.#ctx, renk, yer, boy, alfa);
  }

  /** A ball of tinted glass: lit from the upper left, with a light that goes around its rim. */
  balon(balon: Balon, orta: Nokta, r: number, alfa: number, ustunde: boolean): void {
    const ctx = this.#ctx;
    const { w, h } = this.#an.boyut;
    const dis = r * 1.3;
    if (orta.x < -dis || orta.y < -dis || orta.x > w + dis || orta.y > h + dis) {
      return;
    }
    const { acik, ak } = this.#renkler;
    const ton = this.ton(balon.kume);
    const guc = alfa * (ustunde ? 1.6 : 1);
    const kok = balon.derinlik === 0;
    if (kok) {
      const parlama = this.#an.durur ? 0.5 : nabiz(this.#an.zaman * 0.7, balon.kume);
      const hale = ctx.createRadialGradient(orta.x, orta.y, r * 0.9, orta.x, orta.y, dis);
      hale.addColorStop(0, yazili(ton, Math.min(1, (acik ? 0.16 : 0.2 + 0.14 * parlama) * guc)));
      hale.addColorStop(1, yazili(ton, 0));
      ctx.fillStyle = hale;
      daire(ctx, orta, dis);
      ctx.fill();
      // The ground first, so that a line that goes by does not run through the notes.
      ctx.globalAlpha = alfa;
      ctx.fillStyle = this.#an.zemin;
      daire(ctx, orta, r);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    const cam = ctx.createRadialGradient(
      orta.x - r * 0.35,
      orta.y - r * 0.42,
      0,
      orta.x,
      orta.y,
      r,
    );
    const kat = Math.min(1, guc) * (kok ? 1 : 0.6) * (acik ? 0.7 : 1);
    cam.addColorStop(0, yazili(korRenk(ton, ak, 0.25), 0.26 * kat));
    cam.addColorStop(0.55, yazili(ton, 0.1 * kat));
    cam.addColorStop(0.88, yazili(ton, 0.12 * kat));
    cam.addColorStop(1, yazili(ton, 0.34 * kat));
    ctx.fillStyle = cam;
    daire(ctx, orta, r);
    ctx.fill();
    ctx.strokeStyle = yazili(ton, Math.min(1, (kok ? 0.55 : 0.4) * guc));
    ctx.lineWidth = kok ? 1.5 : 1;
    ctx.stroke();
    if (kok) {
      const aci = this.#an.durur ? -2.2 : this.#an.zaman * 0.4 + balon.kume * 1.7;
      const isik = ctx.createConicGradient(aci, orta.x, orta.y);
      const parlak = korRenk(ton, ak, acik ? 0 : 0.55);
      isik.addColorStop(0, yazili(parlak, Math.min(1, 0.95 * guc)));
      isik.addColorStop(0.03, yazili(parlak, 0));
      isik.addColorStop(0.72, yazili(parlak, 0));
      isik.addColorStop(1, yazili(parlak, Math.min(1, 0.95 * guc)));
      ctx.strokeStyle = isik;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  kopru({ bas, orta, son }: Kopru, [a, b]: [number, number], kalinlik: number, guc: number): void {
    const ctx = this.#ctx;
    // From one colour into the other, over a wide faint band of itself.
    for (const [en, alfa] of [
      [6 + 12 * kalinlik, 0.16],
      [1 + 2.4 * kalinlik, 1],
    ] as const) {
      const gecis = ctx.createLinearGradient(bas.x, bas.y, son.x, son.y);
      gecis.addColorStop(0, yazili(this.ton(a), guc * alfa));
      gecis.addColorStop(1, yazili(this.ton(b), guc * alfa));
      ctx.strokeStyle = gecis;
      ctx.lineWidth = en;
      ctx.beginPath();
      ctx.moveTo(bas.x, bas.y);
      ctx.quadraticCurveTo(orta.x, orta.y, son.x, son.y);
      ctx.stroke();
    }
  }

  koprudekiAkim({ bas, orta, son }: Kopru, sira: number, guc: number): void {
    for (let i = 0; i < KOPRUDE_AKIM; i++) {
      const gidilen = kesir(this.#an.zaman * (0.13 + 0.06 * dagit(sira + i)) + dagit(sira * 3 + i));
      const t = i % 2 === 0 ? gidilen : 1 - gidilen;
      const u = 1 - t;
      const yer = {
        x: u * u * bas.x + 2 * u * t * orta.x + t * t * son.x,
        y: u * u * bas.y + 2 * u * t * orta.y + t * t * son.y,
      };
      this.#kivilcim(yer, 1, Math.sin(Math.PI * gidilen) * guc);
    }
  }

  /** The head of a current. */
  #kivilcim(yer: Nokta, kat: number, alfa: number): void {
    const { isin, vurgu } = this.#renkler;
    this.#isiklar.hale(this.#ctx, vurgu, yer, 9 * kat, 0.8 * alfa);
    this.#isiklar.hale(this.#ctx, isin, yer, 4.5 * kat, alfa);
  }

  /** Embers that rise behind everything. */
  kozler(): void {
    if (this.#an.durur || this.#renkler.acik) {
      return;
    }
    const { w, h } = this.#an.boyut;
    for (let i = 0; i < KOZ_SAYISI; i++) {
      const omur = kesir(this.#an.zaman * (0.02 + 0.03 * dagit(i)) + dagit(i + 0.3));
      const x = dagit(i + 0.6) * w + salin(this.#an.zaman, i, 22).x;
      const boy = 1.6 + 3.4 * dagit(i + 0.8);
      const alfa = Math.sin(Math.PI * omur) * (0.25 + 0.3 * nabiz(this.#an.zaman * 2, i));
      this.#isiklar.hale(this.#ctx, this.ton(i), { x, y: h * (1.02 - omur) }, boy, alfa);
    }
  }

  bulut(kume: number, orta: Nokta, genislik: number, dalgin: boolean): void {
    const parlama = this.#an.durur ? 0.5 : nabiz(this.#an.zaman * 0.5, kume);
    const alfa = (this.#renkler.acik ? 0.12 : 0.17 + 0.08 * parlama) * (dalgin ? 0.4 : 1);
    this.#isiklar.hale(this.#ctx, this.ton(kume), orta, 50 + 2.3 * genislik, alfa);
  }

  /** A current on its way between two notes, with the tail it draws behind it. */
  akim(bas: Nokta, son: Nokta, yol: number, kat: number): void {
    const { isin } = this.#renkler;
    const yolda = (t: number): Nokta => ({ x: ara(bas.x, son.x, t), y: ara(bas.y, son.y, t) });
    const [iz, uc] = [yolda(Math.max(0, yol - 0.3)), yolda(yol)];
    const gecis = this.#ctx.createLinearGradient(iz.x, iz.y, uc.x, uc.y);
    gecis.addColorStop(0, yazili(isin, 0));
    gecis.addColorStop(1, yazili(isin, 0.9));
    this.#ctx.strokeStyle = gecis;
    this.#ctx.lineWidth = 1.6 * kat;
    dogru(this.#ctx, iz, uc);
    this.#kivilcim(uc, kat, 1);
  }

  /** The note a current has arrived at. */
  cakma(kume: number, yer: Nokta, boy: number, alfa: number): void {
    this.#isiklar.hale(this.#ctx, this.ton(kume), yer, boy, alfa);
  }
}

import { korRenk, type Renk, type VaultRenkleri, yazili } from "./renkler";
import type { Nokta } from "./sayfa";

/** The side of a picture that is drawn once and then used for every note of its colour. */
const RESIM = 96;
const BEYAZ: Renk = [1, 1, 1];
const SIYAH: Renk = [0, 0, 0];

type Tur = "tane" | "hale";

/**
 * The glow and the beads of the flat views. A gradient for each of a thousand notes
 * would take too long in every frame; its picture is drawn once for each colour.
 */
export class Isiklar {
  readonly #renkler: VaultRenkleri;
  readonly #resimler = new Map<string, HTMLCanvasElement>();

  constructor(renkler: VaultRenkleri) {
    this.#renkler = renkler;
  }

  /** A bead of glass with an ember in it. */
  tane(ctx: CanvasRenderingContext2D, renk: Renk, yer: Nokta, boy: number, alfa: number): void {
    this.#koy(ctx, this.#resim("tane", renk), yer, boy, alfa);
  }

  /** The light around something; it adds up where the theme's ground is dark enough. */
  hale(ctx: CanvasRenderingContext2D, renk: Renk, yer: Nokta, boy: number, alfa: number): void {
    ctx.globalCompositeOperation = this.#renkler.isil ? "lighter" : "source-over";
    this.#koy(ctx, this.#resim("hale", renk), yer, boy, alfa);
    ctx.globalCompositeOperation = "source-over";
  }

  #koy(
    ctx: CanvasRenderingContext2D,
    resim: HTMLCanvasElement,
    { x, y }: Nokta,
    boy: number,
    alfa: number,
  ): void {
    ctx.globalAlpha = alfa;
    ctx.drawImage(resim, x - boy, y - boy, boy * 2, boy * 2);
    ctx.globalAlpha = 1;
  }

  #resim(tur: Tur, renk: Renk): HTMLCanvasElement {
    const anahtar = `${tur} ${renk.map((kanal) => kanal.toFixed(2)).join(" ")}`;
    const bilinen = this.#resimler.get(anahtar);
    if (bilinen) {
      return bilinen;
    }
    const resim = document.createElement("canvas");
    resim.width = RESIM;
    resim.height = RESIM;
    const ctx = resim.getContext("2d");
    if (ctx) {
      const orta = RESIM / 2;
      const [bas, duraklar] = tur === "tane" ? this.#taneIsigi(renk) : this.#haleIsigi(renk);
      const gecis = ctx.createRadialGradient(orta * bas, orta * bas, 0, orta, orta, orta);
      for (const [yer, boya] of duraklar) {
        gecis.addColorStop(yer, boya);
      }
      ctx.fillStyle = gecis;
      ctx.fillRect(0, 0, RESIM, RESIM);
    }
    this.#resimler.set(anahtar, resim);
    return resim;
  }

  /** Lit from the upper left; its edge is soft for less than a pixel. */
  #taneIsigi(renk: Renk): [number, [number, string][]] {
    const { acik, ak } = this.#renkler;
    const parlak = korRenk(renk, acik ? BEYAZ : ak, acik ? 0.45 : 0.6);
    return [
      0.72,
      [
        [0, yazili(parlak, 1)],
        [0.45, yazili(renk, 1)],
        [0.92, yazili(korRenk(renk, SIYAH, acik ? 0.12 : 0.3), 1)],
        [1, yazili(renk, 0)],
      ],
    ];
  }

  #haleIsigi(renk: Renk): [number, [number, string][]] {
    return [
      1,
      [
        [0, yazili(renk, 0.85)],
        [0.25, yazili(renk, 0.38)],
        [0.55, yazili(renk, 0.1)],
        [1, yazili(renk, 0)],
      ],
    ];
  }
}

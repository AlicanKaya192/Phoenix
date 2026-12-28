/*
 * The notes as bodies that push each other away while their links pull them
 * together, until they rest. The same notes always come to rest in the same way.
 */

export type Bag = readonly [bir: number, oteki: number];

const BAG_UZUNLUGU = 46;
const ITME = 190;
/** Beyond this nobody pushes anybody, so groups without a link stay near. */
const ITME_SINIRI = 520;
const ORTAYA_CEKIM = 0.045;
const SURTUNME = 0.6;
/** What is this far from a crowd, by the crowd's width, sees it as one body. */
const UZAK_SAYILAN = 0.9;
/** At rest below this; it takes about 300 steps from the start. */
const DURGUN = 0.001;
const SOGUMA = 1 - DURGUN ** (1 / 300);
const EN_DERIN = 32;

export class KuvvetAlani {
  readonly x: Float64Array;
  readonly y: Float64Array;
  readonly #vx: Float64Array;
  readonly #vy: Float64Array;
  readonly #baglar: readonly Bag[];
  readonly #derece: Float64Array;
  readonly #agac: ItmeAgaci;
  /** How much still moves: 1 at the start, 0 at rest. */
  #isi: number;
  #taban = 0;
  #tutulan: { sira: number; x: number; y: number } | null = null;

  /** They start at `yerler`, x and y of each one after the other, as warm as `isi` says. */
  constructor(yerler: ArrayLike<number>, baglar: readonly Bag[], isi = 1) {
    const sayi = yerler.length / 2;
    this.x = Float64Array.from({ length: sayi }, (_, i) => yerler[i * 2] ?? 0);
    this.y = Float64Array.from({ length: sayi }, (_, i) => yerler[i * 2 + 1] ?? 0);
    this.#vx = new Float64Array(sayi);
    this.#vy = new Float64Array(sayi);
    this.#derece = new Float64Array(sayi);
    this.#baglar = baglar;
    this.#isi = isi;
    this.#agac = new ItmeAgaci(sayi);
    for (const [a, b] of baglar) {
      this.#derece[a] = (this.#derece[a] ?? 0) + 1;
      this.#derece[b] = (this.#derece[b] ?? 0) + 1;
    }
  }

  get durgun(): boolean {
    return this.#isi < DURGUN && this.#tutulan === null;
  }

  /** One body goes where the user pulls it; the others follow. */
  tut(sira: number, x: number, y: number): void {
    this.#tutulan = { sira, x, y };
    this.#taban = 0.3;
    this.#isi = Math.max(this.#isi, 0.3);
  }

  birak(): void {
    this.#tutulan = null;
    this.#taban = 0;
  }

  /** Runs to the end, or for as long as there is time. */
  dinlendir(enCokMs: number, saat: () => number = () => performance.now()): void {
    const son = saat() + enCokMs;
    while (!this.durgun && saat() < son) {
      this.adim();
    }
  }

  adim(): void {
    const { x, y } = this;
    const [vx, vy] = [this.#vx, this.#vy];
    const isi = this.#isi;
    const sayi = x.length;
    for (const [a, b] of this.#baglar) {
      const [da, db] = [this.#derece[a] ?? 1, this.#derece[b] ?? 1];
      const dx = (x[b] ?? 0) + (vx[b] ?? 0) - (x[a] ?? 0) - (vx[a] ?? 0) || 1e-3;
      const dy = (y[b] ?? 0) + (vy[b] ?? 0) - (y[a] ?? 0) - (vy[a] ?? 0);
      const uzak = Math.hypot(dx, dy) || 1e-3;
      const cekim = (((uzak - BAG_UZUNLUGU) / uzak) * isi) / Math.min(da, db);
      // The one with more links is heavier and moves less.
      const pay = da / (da + db);
      vx[b] = (vx[b] ?? 0) - dx * cekim * pay;
      vy[b] = (vy[b] ?? 0) - dy * cekim * pay;
      vx[a] = (vx[a] ?? 0) + dx * cekim * (1 - pay);
      vy[a] = (vy[a] ?? 0) + dy * cekim * (1 - pay);
    }
    this.#agac.kur(x, y);
    for (let i = 0; i < sayi; i++) {
      this.#agac.it(i, x, y, vx, vy, ITME * isi);
      vx[i] = ((vx[i] ?? 0) - (x[i] ?? 0) * ORTAYA_CEKIM * isi) * SURTUNME;
      vy[i] = ((vy[i] ?? 0) - (y[i] ?? 0) * ORTAYA_CEKIM * isi) * SURTUNME;
    }
    for (let i = 0; i < sayi; i++) {
      x[i] = (x[i] ?? 0) + (vx[i] ?? 0);
      y[i] = (y[i] ?? 0) + (vy[i] ?? 0);
    }
    if (this.#tutulan) {
      const { sira } = this.#tutulan;
      x[sira] = this.#tutulan.x;
      y[sira] = this.#tutulan.y;
      vx[sira] = 0;
      vy[sira] = 0;
    }
    this.#isi += (this.#taban - this.#isi) * SOGUMA;
  }
}

/** Squares within squares (Barnes and Hut): a far crowd pushes as one, so many notes stay quick. */
class ItmeAgaci {
  readonly #cocuk: Int32Array;
  readonly #kutle: Float64Array;
  readonly #ox: Float64Array;
  readonly #oy: Float64Array;
  readonly #boy: Float64Array;
  #sayi = 0;
  readonly #yigin: number[] = [];

  constructor(cisim: number) {
    // Each body splits a square a few times at most before it is alone in one.
    const yer = Math.max(16, cisim * 8);
    this.#cocuk = new Int32Array(yer * 4);
    this.#kutle = new Float64Array(yer);
    this.#ox = new Float64Array(yer);
    this.#oy = new Float64Array(yer);
    this.#boy = new Float64Array(yer);
  }

  #ac(boy: number): number {
    const bu = this.#sayi;
    this.#sayi += 1;
    this.#cocuk.fill(0, bu * 4, bu * 4 + 4);
    this.#kutle[bu] = 0;
    this.#ox[bu] = 0;
    this.#oy[bu] = 0;
    this.#boy[bu] = boy;
    return bu;
  }

  kur(x: Float64Array, y: Float64Array): void {
    let [az, cok] = [Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY];
    for (let i = 0; i < x.length; i++) {
      az = Math.min(az, x[i] ?? 0, y[i] ?? 0);
      cok = Math.max(cok, x[i] ?? 0, y[i] ?? 0);
    }
    this.#sayi = 0;
    const kok = this.#ac(Math.max(1, cok - az));
    for (let i = 0; i < x.length; i++) {
      this.#koy(kok, x[i] ?? 0, y[i] ?? 0, az, az);
    }
  }

  /** Down to a square of its own; a square that held one body gives it to a smaller one first. */
  #koy(kok: number, x: number, y: number, solUst: number, ust: number): void {
    let [bu, sx, sy] = [kok, solUst, ust];
    for (let derinlik = 0; ; derinlik++) {
      const kutle = this.#kutle[bu] ?? 0;
      const [ox, oy] = [this.#ox[bu] ?? 0, this.#oy[bu] ?? 0];
      this.#kutle[bu] = kutle + 1;
      this.#ox[bu] = (ox * kutle + x) / (kutle + 1);
      this.#oy[bu] = (oy * kutle + y) / (kutle + 1);
      if (kutle === 0 || derinlik === EN_DERIN || this.#sayi + 2 >= this.#kutle.length) {
        return;
      }
      const yari = (this.#boy[bu] ?? 1) / 2;
      if (kutle === 1) {
        const eski = this.#altta(bu, ox, oy, sx + yari, sy + yari, yari);
        this.#kutle[eski] = 1;
        this.#ox[eski] = ox;
        this.#oy[eski] = oy;
      }
      const alt = this.#altta(bu, x, y, sx + yari, sy + yari, yari);
      sx += x >= sx + yari ? yari : 0;
      sy += y >= sy + yari ? yari : 0;
      bu = alt;
    }
  }

  #altta(bu: number, x: number, y: number, ox: number, oy: number, yari: number): number {
    const yer = bu * 4 + (x >= ox ? 1 : 0) + (y >= oy ? 2 : 0);
    const mevcut = this.#cocuk[yer] ?? 0;
    if (mevcut !== 0) {
      return mevcut;
    }
    const yeni = this.#ac(yari);
    this.#cocuk[yer] = yeni;
    return yeni;
  }

  it(
    i: number,
    x: Float64Array,
    y: Float64Array,
    vx: Float64Array,
    vy: Float64Array,
    guc: number,
  ): void {
    const [bx, by] = [x[i] ?? 0, y[i] ?? 0];
    const yigin = this.#yigin;
    let [ix, iy] = [0, 0];
    yigin.push(0);
    while (yigin.length > 0) {
      const bu = yigin.pop() ?? 0;
      const kutle = this.#kutle[bu] ?? 0;
      const [dx, dy] = [bx - (this.#ox[bu] ?? 0), by - (this.#oy[bu] ?? 0)];
      const kare = dx * dx + dy * dy;
      const boy = this.#boy[bu] ?? 0;
      const c = bu * 4;
      const [a, b, e, f] = [
        this.#cocuk[c] ?? 0,
        this.#cocuk[c + 1] ?? 0,
        this.#cocuk[c + 2] ?? 0,
        this.#cocuk[c + 3] ?? 0,
      ];
      const yaprak = a + b + e + f === 0;
      if (yaprak || boy * boy < kare * UZAK_SAYILAN * UZAK_SAYILAN) {
        if (kare < ITME_SINIRI * ITME_SINIRI && kare > 0) {
          const itme = (guc * kutle) / Math.max(kare, 25);
          ix += dx * itme;
          iy += dy * itme;
        }
        continue;
      }
      for (const alt of [a, b, e, f]) {
        if (alt !== 0) {
          yigin.push(alt);
        }
      }
    }
    vx[i] = (vx[i] ?? 0) + ix;
    vy[i] = (vy[i] ?? 0) + iy;
  }
}

import { ara } from "./geometri";

/** Where every moving part of the scene is now. */
export interface Hareket {
  /** From the wheel (0) to the open project (1). */
  tau: number;
  /** How much of the panel's room the scene has given up. */
  panel: number;
  egim: number;
  sapma: number;
  /** The seconds the scene has been moving; it drives what flows along the lines. */
  zaman: number;
}

export interface Hedef {
  acik: boolean;
  panel: boolean;
}

/** Where the pointer turns the scene to, in degrees. */
export type Bakis = Pick<Hareket, "egim" | "sapma">;

const GECIS_SN = 0.8;
const YUMUSAMA_SN = 0.12;
const YAKIN = 0.002;
const YAKIN_DERECE = 0.02;

export function ilerlet(hareket: Hareket, hedef: Hedef, bakis: Bakis, gecenSn: number): Hareket {
  const adim = gecenSn / GECIS_SN;
  const yaklas = 1 - Math.exp(-gecenSn / YUMUSAMA_SN);
  const kapan = (simdiki: number, son: number, yakin: number) =>
    Math.abs(son - simdiki) <= yakin ? son : ara(simdiki, son, yaklas);
  return {
    tau: hedef.acik ? Math.min(1, hareket.tau + adim) : Math.max(0, hareket.tau - adim),
    panel: kapan(hareket.panel, hedef.panel ? 1 : 0, YAKIN),
    egim: kapan(hareket.egim, bakis.egim, YAKIN_DERECE),
    sapma: kapan(hareket.sapma, bakis.sapma, YAKIN_DERECE),
    zaman: hareket.zaman + gecenSn,
  };
}

/** The end of every motion at once, for those who turned motion off. */
export function hareketsiz(hareket: Hareket, hedef: Hedef): Hareket {
  return {
    ...hareket,
    tau: hedef.acik ? 1 : 0,
    panel: hedef.panel ? 1 : 0,
    egim: 0,
    sapma: 0,
  };
}

/** Whether something is still on its way to where it should be. */
export function yolda(hareket: Hareket, hedef: Hedef, bakis: Bakis): boolean {
  return (
    hareket.tau !== (hedef.acik ? 1 : 0) ||
    hareket.panel !== (hedef.panel ? 1 : 0) ||
    hareket.egim !== bakis.egim ||
    hareket.sapma !== bakis.sapma
  );
}

export interface Sahne {
  /** Draws the scene after so many seconds. */
  ciz: (gecenSn: number) => void;
  hareketKapali: () => boolean;
  /** Something is on its way to where it should be. */
  gecisVar: () => boolean;
  /** Something flows for as long as the agents work. */
  canli: () => boolean;
  /** Between frames while it only flows and nobody touches it. */
  sakinAralikMs?: number;
}

/** The scene keeps its full speed this long after the user last touched it. */
const ETKIN_MS = 2_500;
/** Between frames while agents work and nobody touches the scene. */
const SAKIN_ARALIK_MS = 83;
const EN_UZUN_KARE_SN = 0.1;
const ILK_KARE_SN = 1 / 60;

/**
 * Draws the scene only as often as something in it moves: every frame while the
 * user is at it, slowly while agents work, and not at all when nothing moves,
 * motion is off or the window cannot be seen.
 */
export class KareDongusu {
  readonly #sahne: Sahne;
  #kareNo = 0;
  #sayacNo = 0;
  #sonKareMs: number | null = null;
  #sonDokunusMs = Number.NEGATIVE_INFINITY;
  #istendi = false;
  #kapali = false;

  constructor(sahne: Sahne) {
    this.#sahne = sahne;
    document.addEventListener("visibilitychange", this.#gorunurlukDegisti);
  }

  /** The user is at it: draw every frame for a while. */
  dokun(): void {
    this.#sonDokunusMs = performance.now();
    this.iste();
  }

  /** The content changed: one more frame, without going to full speed for it. */
  iste(): void {
    this.#istendi = true;
    this.#sayaciDurdur();
    this.#planla();
  }

  kapat(): void {
    this.#kapali = true;
    this.#dur();
    document.removeEventListener("visibilitychange", this.#gorunurlukDegisti);
  }

  #gorunurlukDegisti = () => {
    if (document.hidden) {
      this.#dur();
    } else {
      this.iste();
    }
  };

  #dur(): void {
    cancelAnimationFrame(this.#kareNo);
    this.#kareNo = 0;
    this.#sayaciDurdur();
    this.#sonKareMs = null;
  }

  #sayaciDurdur(): void {
    clearTimeout(this.#sayacNo);
    this.#sayacNo = 0;
  }

  #planla(): void {
    if (this.#kapali || this.#kareNo || this.#sayacNo || document.hidden) {
      return;
    }
    const surer =
      !this.#sahne.hareketKapali() &&
      (performance.now() - this.#sonDokunusMs < ETKIN_MS || this.#sahne.gecisVar());
    if (surer || this.#istendi) {
      this.#kareNo = requestAnimationFrame(this.#kare);
    } else if (!this.#sahne.hareketKapali() && this.#sahne.canli()) {
      this.#sayacNo = window.setTimeout(() => {
        this.#sayacNo = 0;
        this.#kareNo = requestAnimationFrame(this.#kare);
      }, this.#sahne.sakinAralikMs ?? SAKIN_ARALIK_MS);
    } else {
      this.#sonKareMs = null;
    }
  }

  #kare = (simdiMs: number) => {
    this.#kareNo = 0;
    const gecen = this.#sonKareMs === null ? ILK_KARE_SN : (simdiMs - this.#sonKareMs) / 1_000;
    this.#sonKareMs = simdiMs;
    this.#istendi = false;
    this.#sahne.ciz(Math.min(EN_UZUN_KARE_SN, Math.max(0, gecen)));
    this.#planla();
  };
}

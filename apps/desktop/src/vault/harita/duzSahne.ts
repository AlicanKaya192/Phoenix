import { ara, sinirla } from "../../oda/harita/geometri";
import { KareDongusu } from "../../oda/harita/hareket";
import { type Kutu, kesisir } from "./etiket";
import { type Bag, KuvvetAlani } from "./kuvvet";
import { type Balon, noktaBoyu, type Paket, paketle } from "./paket";
import { korRenk, type Renk, type VaultRenkleri, vaultRenkleri, yazili } from "./renkler";
import type { HaritaSahnesi, SahneGirdisi, SahneOgeleri, SahneOlaylari } from "./sahne";
import {
  boyuIzle,
  daire,
  denetimde,
  dinle,
  dogru,
  ipucunuKoy,
  type Nokta,
  ogeYap,
  TIK_KAYMASI,
  TIK_YARICAPI,
  temayiIzle,
  yondekiNot,
} from "./sayfa";
import type { HaritaVerisi } from "./veri";
import { KutuIzgarasi, kisalt, satirlaraBol } from "./yazi";

const YEDEK_SAHNE = { w: 860, h: 640 };
const EN_COK_DPR = 2;
/** The graph's unit is this much smaller than the balloons', so that the one flows into the other. */
const AG_KATI = 40;
const GECIS_SN = 0.7;
/** Before the graph is first shown, it has this long to unfold. */
const ILK_ACILMA_MS = 60;
const DINLENME_MS = 600;
const ADIM_SN = 1 / 60;
/** What the picture leaves free at the page's edges, for the legend and the buttons. */
const BOSLUK = { yan: 28, ust: 40, alt: 54 };
/** The largest a unit is drawn while the whole picture is shown. */
const EN_BUYUK = { kume: 130, duzlem: 1.7 };
const YAKINLIK_SINIRI = { az: 0.5, cok: 24 };
const EN_COK_NOT_ADI = 220;
/** From this scale on a balloon has room for the names of its notes. */
const ADLI_OLCEK = 24;
const AD_BOYU = 11.5;
const AD_SATIRI = 14;
/** A name is at least so wide before it is broken, and in the graph at most. */
const AD_GENISLIGI = { enAz: 78, ag: 190 };
const KLASOR_BOYU = 12;

interface Bakis extends Nokta {
  /** Pixels per unit; `x` and `y` are in the middle of the page. */
  olcek: number;
}

type Basilan =
  | { tur: "bos"; bas: Nokta; bakis: Bakis; yol: number }
  | { tur: "not"; not: number; bas: Nokta; yol: number };

const yumusat = (t: number) => 1 - (1 - t) ** 3;

/** The two flat views: folders as balloons, and the notes as a graph that moves by itself. */
export class DuzSahne implements HaritaSahnesi {
  readonly #ogeler: SahneOgeleri;
  readonly #ctx: CanvasRenderingContext2D | null;
  readonly #dongu: KareDongusu;
  readonly #birak: (() => void)[] = [];
  readonly #ipucu: HTMLElement;
  #girdi: SahneGirdisi;
  #olaylar: SahneOlaylari;
  #renkler: VaultRenkleri;
  #yazi = { aile: "sans-serif", renk: "CanvasText", zemin: "Canvas" };
  #paket: Paket;
  #baglar: Bag[];
  /** How many links there are between two groups. */
  #kopruler: { a: number; b: number; sayi: number }[];
  #alan: KuvvetAlani;
  #boyut = YEDEK_SAHNE;
  #dpr = 1;
  /** Where the balloons' dots come from while they go to their places, and how far they are. */
  #gelen: Float32Array | null = null;
  #gecis = 1;
  #bakis: Bakis = { x: 0, y: 0, olcek: 1 };
  #hedef: Bakis = { x: 0, y: 0, olcek: 1 };
  /** The user has moved the picture; it does not fit itself any more. */
  #elle = false;
  #odakBalon: Balon | null = null;
  #ustunde: number | null = null;
  #ustundeBalon: Balon | null = null;
  #basilan: Basilan | null = null;

  constructor(ogeler: SahneOgeleri, girdi: SahneGirdisi, olaylar: SahneOlaylari) {
    this.#ogeler = ogeler;
    this.#girdi = girdi;
    this.#olaylar = olaylar;
    this.#ctx = ogeler.ustTuval.getContext("2d");
    this.#renkler = vaultRenkleri(ogeler.sahne);
    this.#paket = paketle(girdi.veri);
    this.#baglar = baglari(girdi.veri);
    this.#kopruler = kopruler(girdi.veri);
    this.#alan = this.#yeniAlan();
    this.#ipucu = ogeYap("vh-ipucu", ogeler.etiketler);
    if (girdi.gorunum === "duzlem") {
      this.#alan.dinlendir(ILK_ACILMA_MS);
    }
    this.#dongu = new KareDongusu({
      ciz: (gecenSn) => this.#kare(gecenSn),
      hareketKapali: () => this.#girdi.hareketKapali,
      gecisVar: () => this.#yolda(),
      canli: () => false,
    });
    this.#yaziyiOku();
    this.#boyutla();
    this.#bakis = { ...this.#hedef };
    this.#dinle();
    this.#olaylar.onSigmayan(0);
    this.#dongu.iste();
  }

  get cizebilir(): boolean {
    return this.#ctx !== null;
  }

  guncelle(girdi: SahneGirdisi, olaylar: SahneOlaylari): void {
    const eski = this.#girdi;
    this.#girdi = girdi;
    this.#olaylar = olaylar;
    if (eski.veri !== girdi.veri) {
      this.#yeniVeri(eski.veri);
    }
    if (eski.gorunum !== girdi.gorunum) {
      this.#gorunumeGec();
    }
    if (eski.odak !== girdi.odak && this.#odakBalon?.kume !== girdi.odak) {
      this.#balonaBak(this.#paket.balonlar.find(({ kume }) => kume === girdi.odak) ?? null);
    }
    this.#dongu.dokun();
  }

  yakinlas(kat: number, nokta?: Nokta): void {
    const { w, h } = this.#boyut;
    const { x, y } = nokta ?? { x: w / 2, y: h / 2 };
    const tam = this.#sigan(null).olcek;
    const olcek = sinirla(
      this.#hedef.olcek * kat,
      tam * YAKINLIK_SINIRI.az,
      Math.max(tam, 1) * YAKINLIK_SINIRI.cok,
    );
    // What is under the pointer stays under it.
    const fark = 1 / this.#hedef.olcek - 1 / olcek;
    this.#hedef = {
      x: this.#hedef.x + (x - w / 2) * fark,
      y: this.#hedef.y + (y - h / 2) * fark,
      olcek,
    };
    this.#elle = true;
    this.#dongu.dokun();
  }

  sifirla(): void {
    this.#elle = false;
    this.#hedef = this.#sigan(this.#odakBalon);
    this.#dongu.dokun();
  }

  komsu(yonX: number, yonY: number): number | null {
    const { veri, secili } = this.#girdi;
    if (secili === null) {
      return veri.yollar.length > 0 ? 0 : null;
    }
    const yeri = (not: number) => this.#sayfada(this.#yer(not));
    return yondekiNot(secili, yonX, yonY, veri.baglar[secili] ?? [], veri.yollar.length, yeri);
  }

  kapat(): void {
    this.#dongu.kapat();
    for (const birak of this.#birak) {
      birak();
    }
    this.#ipucu.remove();
    this.#ogeler.sahne.classList.remove("basilir", "tutuyor");
    const { width, height } = this.#ogeler.ustTuval;
    this.#ctx?.setTransform(1, 0, 0, 1, 0, 0);
    this.#ctx?.clearRect(0, 0, width, height);
  }

  /* What is drawn, and where it is. */

  get #duzlem(): boolean {
    return this.#girdi.gorunum === "duzlem";
  }

  #yeniAlan(): KuvvetAlani {
    return new KuvvetAlani(
      this.#paket.yerler.map((deger) => deger * AG_KATI),
      this.#baglar,
    );
  }

  /** The notes changed, or were only looked at again: whoever is still there stays where it is. */
  #yeniVeri(eski: HaritaVerisi): void {
    const { veri } = this.#girdi;
    const onceki = new Map(eski.yollar.map((yol, not) => [yol, not]));
    const { x, y } = this.#alan;
    this.#paket = paketle(veri);
    this.#baglar = baglari(veri);
    this.#kopruler = kopruler(veri);
    const ayni = onceki.size === veri.yollar.length && veri.yollar.every((yol) => onceki.has(yol));
    const yerler = veri.yollar.flatMap((yol, not) => {
      const eskisi = onceki.get(yol);
      return eskisi === undefined
        ? [...this.#paket.yerler.subarray(not * 2, not * 2 + 2)].map((deger) => deger * AG_KATI)
        : [x[eskisi] ?? 0, y[eskisi] ?? 0];
    });
    const baglarAyni = eski.bagSayisi === veri.bagSayisi;
    this.#alan = new KuvvetAlani(yerler, this.#baglar, ayni && baglarAyni ? 0 : 0.5);
    this.#gelen = null;
    this.#gecis = 1;
    this.#ustunde = null;
    this.#ustundeBalon = null;
    this.#basilan = null;
    const { kume, yol } = this.#odakBalon ?? {};
    this.#odakBalon =
      this.#paket.balonlar.find((bu) => bu.yol === yol) ??
      this.#paket.balonlar.find((bu) => bu.kume === kume) ??
      null;
    this.#uydur();
  }

  /** The dots leave from where they are; only the unit changes, and the picture with it. */
  #gorunumeGec(): void {
    const kat = this.#duzlem ? 1 / AG_KATI : AG_KATI;
    if (this.#duzlem) {
      const simdi = this.#girdi.veri.yollar.flatMap((_, not) => {
        const { x, y } = this.#balondaki(not);
        return [x * AG_KATI, y * AG_KATI];
      });
      this.#alan = new KuvvetAlani(simdi, this.#baglar);
      this.#odakBalon = null;
    } else {
      this.#gelen = Float32Array.from({ length: this.#alan.x.length * 2 }, (_, i) => {
        const eksen = i % 2 === 0 ? this.#alan.x : this.#alan.y;
        return (eksen[i >> 1] ?? 0) / AG_KATI;
      });
      this.#gecis = 0;
    }
    const { x, y, olcek } = this.#bakis;
    this.#bakis = { x: x / kat, y: y / kat, olcek: olcek * kat };
    this.#elle = false;
    this.#ustunde = null;
    this.#ustundeBalon = null;
    this.#hedef = this.#sigan(this.#odakBalon);
  }

  /** In the view's own unit. */
  #yer(not: number): Nokta {
    return this.#duzlem
      ? { x: this.#alan.x[not] ?? 0, y: this.#alan.y[not] ?? 0 }
      : this.#balondaki(not);
  }

  #balondaki(not: number): Nokta {
    const { yerler } = this.#paket;
    const son = { x: yerler[not * 2] ?? 0, y: yerler[not * 2 + 1] ?? 0 };
    if (!this.#gelen || this.#gecis >= 1) {
      return son;
    }
    const e = yumusat(this.#gecis);
    return {
      x: ara(this.#gelen[not * 2] ?? 0, son.x, e),
      y: ara(this.#gelen[not * 2 + 1] ?? 0, son.y, e),
    };
  }

  #sayfada({ x, y }: Nokta): Nokta {
    const { w, h } = this.#boyut;
    const b = this.#bakis;
    return { x: (x - b.x) * b.olcek + w / 2, y: (y - b.y) * b.olcek + h / 2 };
  }

  #haritada({ x, y }: Nokta): Nokta {
    const { w, h } = this.#boyut;
    const b = this.#bakis;
    return { x: (x - w / 2) / b.olcek + b.x, y: (y - h / 2) / b.olcek + b.y };
  }

  /**
   * How large a note's dot is, in pixels. Nearer, the dots grow more slowly than
   * the room between them, where the names go.
   */
  #boy(not: number): number {
    const { veri } = this.#girdi;
    const { olcek } = this.#bakis;
    if (!this.#duzlem) {
      const buyume = Math.min(olcek, ADLI_OLCEK * (olcek / ADLI_OLCEK) ** 0.5);
      return sinirla(noktaBoyu(veri, not) * buyume, 1.4, 24);
    }
    const bag = Math.min(1, (veri.baglar[not]?.length ?? 0) / veri.enCokBag);
    return Math.max(1.8, (3.4 + 9 * bag ** 0.8) * olcek ** 0.7);
  }

  /** The camera that shows one balloon, or everything. */
  #sigan(balon: Balon | null): Bakis {
    const { w, h } = this.#boyut;
    let [sol, sag, ust, alt] = [Infinity, -Infinity, Infinity, -Infinity];
    const genislet = (x: number, y: number, r: number) => {
      sol = Math.min(sol, x - r);
      sag = Math.max(sag, x + r);
      ust = Math.min(ust, y - r);
      alt = Math.max(alt, y + r);
    };
    if (this.#duzlem) {
      const { x, y } = this.#alan;
      x.forEach((deger, not) => {
        genislet(deger, y[not] ?? 0, 12);
      });
    } else {
      for (const { x, y, r } of balon ? [balon] : this.#paket.balonlar) {
        genislet(x, y, r);
      }
    }
    if (sag < sol) {
      return { x: 0, y: 0, olcek: 1 };
    }
    const enBuyuk = this.#duzlem ? EN_BUYUK.duzlem : EN_BUYUK.kume;
    const olcek = Math.min(
      Math.max(60, w - 2 * BOSLUK.yan) / (sag - sol),
      Math.max(60, h - BOSLUK.ust - BOSLUK.alt) / (alt - ust),
      enBuyuk,
    );
    return {
      x: (sol + sag) / 2,
      y: (ust + alt) / 2 + (BOSLUK.alt - BOSLUK.ust) / 2 / olcek,
      olcek,
    };
  }

  #uydur(): void {
    if (!this.#elle) {
      this.#hedef = this.#sigan(this.#odakBalon);
    }
  }

  #balonaBak(balon: Balon | null): void {
    this.#odakBalon = balon;
    if (!this.#duzlem) {
      this.#elle = false;
      this.#uydur();
    }
  }

  /* The page. */

  #yaziyiOku(): void {
    const stil = getComputedStyle(this.#ogeler.sahne);
    const oku = (ad: string, yedek: string) => stil.getPropertyValue(ad).trim() || yedek;
    this.#yazi = {
      aile: stil.fontFamily || "sans-serif",
      renk: oku("--fg", "CanvasText"),
      zemin: oku("--bg", "Canvas"),
    };
  }

  #boyutla(): void {
    const { sahne, ustTuval } = this.#ogeler;
    const [w, h] = [sahne.clientWidth || YEDEK_SAHNE.w, sahne.clientHeight || YEDEK_SAHNE.h];
    this.#boyut = { w, h };
    this.#dpr = Math.min(window.devicePixelRatio || 1, EN_COK_DPR);
    ustTuval.width = Math.round(w * this.#dpr);
    ustTuval.height = Math.round(h * this.#dpr);
    this.#uydur();
  }

  #dinle(): void {
    const { sahne } = this.#ogeler;
    this.#birak.push(
      boyuIzle(sahne, () => {
        this.#boyutla();
        this.#bakis = { ...this.#hedef };
        // Resizing clears the canvas; waiting for the next frame would flash.
        this.#ciz();
      }),
      temayiIzle(() => {
        this.#renkler = vaultRenkleri(sahne);
        this.#yaziyiOku();
        this.#dongu.iste();
      }),
      dinle(sahne, "pointerdown", this.#basildi),
      dinle(sahne, "pointermove", this.#gezdi),
      dinle(sahne, "pointerup", this.#birakildi),
      dinle(sahne, "pointercancel", () => this.#birakti()),
      dinle(sahne, "pointerleave", () => {
        this.#ustunde = null;
        this.#ustundeBalon = null;
        this.#dongu.dokun();
      }),
      dinle(
        sahne,
        "wheel",
        (olay) => {
          olay.preventDefault();
          this.yakinlas(Math.exp(-olay.deltaY * 0.0016), this.#yerel(olay));
        },
        { passive: false },
      ),
      dinle(sahne, "dblclick", (olay) => {
        if (!denetimde(olay)) {
          const not = this.#enYakin(this.#yerel(olay));
          if (not === null) {
            this.sifirla();
          } else {
            this.#olaylar.onAc(not);
          }
        }
      }),
    );
  }

  #yerel(olay: MouseEvent): Nokta {
    const kose = this.#ogeler.sahne.getBoundingClientRect();
    return { x: olay.clientX - kose.left, y: olay.clientY - kose.top };
  }

  #enYakin(nokta: Nokta): number | null {
    let en: number | null = null;
    let enUzak = Number.POSITIVE_INFINITY;
    for (let not = 0; not < this.#girdi.veri.yollar.length; not++) {
      const yer = this.#sayfada(this.#yer(not));
      const uzak = Math.hypot(yer.x - nokta.x, yer.y - nokta.y) - this.#boy(not);
      if (uzak < enUzak) {
        [en, enUzak] = [not, uzak];
      }
    }
    return enUzak <= TIK_YARICAPI / 2 ? en : null;
  }

  /** The innermost balloon at a point. */
  #balonda(nokta: Nokta): Balon | null {
    if (this.#duzlem) {
      return null;
    }
    const { x, y } = this.#haritada(nokta);
    return this.#paket.balonlar.filter((b) => Math.hypot(b.x - x, b.y - y) <= b.r).at(-1) ?? null;
  }

  #basildi = (olay: PointerEvent) => {
    if (olay.button !== 0 || denetimde(olay)) {
      return;
    }
    const bas = this.#yerel(olay);
    const not = this.#enYakin(bas);
    this.#basilan =
      not !== null && this.#duzlem
        ? { tur: "not", not, bas, yol: 0 }
        : { tur: "bos", bas, bakis: { ...this.#hedef }, yol: 0 };
    this.#ogeler.sahne.setPointerCapture?.(olay.pointerId);
  };

  #gezdi = (olay: PointerEvent) => {
    const nokta = this.#yerel(olay);
    const basilan = this.#basilan;
    if (basilan) {
      const [dx, dy] = [nokta.x - basilan.bas.x, nokta.y - basilan.bas.y];
      basilan.yol = Math.max(basilan.yol, Math.abs(dx) + Math.abs(dy));
      if (basilan.yol > TIK_KAYMASI) {
        this.#ogeler.sahne.classList.add("tutuyor");
        this.#elle = true;
        if (basilan.tur === "not") {
          const { x, y } = this.#haritada(nokta);
          this.#alan.tut(basilan.not, x, y);
        } else {
          const { x, y, olcek } = basilan.bakis;
          this.#hedef = { x: x - dx / olcek, y: y - dy / olcek, olcek };
          this.#bakis = { ...this.#hedef };
        }
      }
    } else {
      const uzerinde = denetimde(olay) ? null : this.#enYakin(nokta);
      this.#ustunde = uzerinde;
      this.#ustundeBalon = denetimde(olay) ? null : this.#balonda(nokta);
      const basilir = uzerinde !== null || this.#ustundeBalon !== null;
      this.#ogeler.sahne.classList.toggle("basilir", basilir);
    }
    this.#dongu.dokun();
  };

  #birakildi = (olay: PointerEvent) => {
    const basilan = this.#basilan;
    this.#birakti();
    if (!basilan || basilan.yol > TIK_KAYMASI) {
      return;
    }
    const nokta = this.#yerel(olay);
    const not = this.#enYakin(nokta);
    if (not !== null || this.#duzlem) {
      this.#olaylar.onSec(not);
      return;
    }
    // Pressed again, the balloon one is in leads back out of it.
    const balon = this.#balonda(nokta);
    const yeni = balon !== null && balon === this.#odakBalon ? this.#disi(balon) : balon;
    this.#balonaBak(yeni);
    this.#olaylar.onKume(yeni?.kume ?? null);
  };

  #disi(balon: Balon): Balon | null {
    return (
      this.#paket.balonlar
        .filter((b) => b.kume === balon.kume && b.derinlik < balon.derinlik)
        .filter((b) => Math.hypot(b.x - balon.x, b.y - balon.y) < b.r)
        .at(-1) ?? null
    );
  }

  #birakti(): void {
    this.#basilan = null;
    this.#alan.birak();
    this.#ogeler.sahne.classList.remove("tutuyor");
    this.#dongu.dokun();
  }

  /* A frame. */

  #yolda(): boolean {
    const [b, h] = [this.#bakis, this.#hedef];
    const uzak = (Math.abs(b.x - h.x) + Math.abs(b.y - h.y)) * h.olcek;
    return (
      this.#gecis < 1 ||
      (this.#duzlem && !this.#alan.durgun) ||
      uzak > 0.3 ||
      Math.abs(b.olcek / h.olcek - 1) > 0.001
    );
  }

  #kare(gecenSn: number): void {
    if (this.#girdi.hareketKapali) {
      this.#gecis = 1;
      if (this.#duzlem) {
        this.#alan.dinlendir(DINLENME_MS);
      }
      this.#uydur();
      this.#bakis = { ...this.#hedef };
    } else {
      this.#ilerle(gecenSn);
    }
    this.#ciz();
  }

  #ilerle(gecenSn: number): void {
    this.#gecis = Math.min(1, this.#gecis + gecenSn / GECIS_SN);
    if (this.#gecis >= 1) {
      this.#gelen = null;
    }
    if (this.#duzlem && !this.#alan.durgun) {
      // As many steps as time has passed, but never so many that the page waits for them.
      const adet = sinirla(Math.round(gecenSn / ADIM_SN), 1, 3);
      for (let i = 0; i < adet; i++) {
        this.#alan.adim();
      }
      this.#uydur();
    }
    const yaklas = 1 - Math.exp(-gecenSn / 0.12);
    const [b, h] = [this.#bakis, this.#hedef];
    this.#bakis = {
      x: ara(b.x, h.x, yaklas),
      y: ara(b.y, h.y, yaklas),
      olcek: b.olcek * (h.olcek / b.olcek) ** yaklas,
    };
  }

  /** Which notes are looked at; `null` when all of them are. */
  #bakilanlar(): ReadonlySet<number> | null {
    const { secili, eslesenler, odak, veri } = this.#girdi;
    const bakilan = this.#ustunde ?? secili;
    if (bakilan !== null) {
      return new Set([bakilan, ...(veri.baglar[bakilan] ?? [])]);
    }
    if (eslesenler) {
      return new Set(eslesenler);
    }
    return odak !== null && this.#duzlem ? new Set(veri.kumeler[odak]?.notlar) : null;
  }

  #ciz(): void {
    const ctx = this.#ctx;
    if (!ctx) {
      return;
    }
    const { w, h } = this.#boyut;
    const { veri } = this.#girdi;
    ctx.setTransform(this.#dpr, 0, 0, this.#dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.lineCap = "round";
    const bakilanlar = this.#bakilanlar();
    const yerler = veri.yollar.map((_, not) => this.#sayfada(this.#yer(not)));
    if (this.#duzlem) {
      this.#aglariCiz(ctx, yerler, bakilanlar);
    } else {
      this.#balonlariCiz(ctx, bakilanlar !== null);
      this.#secilininBaglari(ctx, yerler);
    }
    this.#noktalariCiz(ctx, yerler, bakilanlar);
    const dolu = this.#duzlem ? [] : [...this.#klasorAdlari(ctx), ...this.#noktaKutulari(yerler)];
    this.#notAdlari(ctx, yerler, bakilanlar, dolu);
    const ustunde = this.#basilan ? null : this.#ustunde;
    const yer = ustunde === null ? undefined : yerler[ustunde];
    ipucunuKoy(
      this.#ipucu,
      ustunde === null ? null : this.#girdi.ipucu(ustunde),
      yer ?? { x: 0, y: 0 },
      w,
    );
  }

  #ton(kume: number): Renk {
    const { tonlar } = this.#renkler;
    return tonlar[kume % tonlar.length] as Renk;
  }

  #aglariCiz(
    ctx: CanvasRenderingContext2D,
    yerler: readonly Nokta[],
    bakilanlar: ReadonlySet<number> | null,
  ): void {
    const { cizgi, vurgu } = this.#renkler;
    const bakilan = this.#ustunde ?? this.#girdi.secili;
    ctx.strokeStyle = yazili(cizgi, bakilanlar ? 0.1 : 0.34);
    ctx.lineWidth = sinirla(this.#bakis.olcek, 0.6, 1.4);
    ctx.beginPath();
    const vurgulu: Bag[] = [];
    for (const bag of this.#baglar) {
      const [a, b] = [yerler[bag[0]], yerler[bag[1]]];
      if (bag.includes(bakilan ?? -1)) {
        vurgulu.push(bag);
      } else if (a && b) {
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
      }
    }
    ctx.stroke();
    ctx.strokeStyle = yazili(vurgu, 0.85);
    ctx.lineWidth = 1.6;
    for (const [bir, oteki] of vurgulu) {
      const [a, b] = [yerler[bir], yerler[oteki]];
      if (a && b) {
        dogru(ctx, a, b);
      }
    }
  }

  #balonlariCiz(ctx: CanvasRenderingContext2D, dalgin: boolean): void {
    const { olcek } = this.#bakis;
    const kokler = this.#paket.balonlar.filter(({ derinlik }) => derinlik === 0);
    const bakilan = this.#ustundeBalon?.kume ?? this.#odakBalon?.kume ?? null;
    const enCok = Math.max(1, ...this.#kopruler.map(({ sayi }) => sayi));
    const alfa = yumusat(this.#gecis);
    for (const { a, b, sayi } of this.#kopruler) {
      const [bir, oteki] = [kokler[a], kokler[b]];
      if (bir && oteki) {
        const onun = a === bakilan || b === bakilan;
        const guc = bakilan === null ? 0.22 : onun ? 0.6 : 0.07;
        ctx.strokeStyle = yazili(
          onun ? this.#renkler.vurgu : this.#renkler.cizgi,
          guc * alfa * (dalgin ? 0.4 : 1),
        );
        ctx.lineWidth = 1 + 7 * Math.sqrt(sayi / enCok);
        kopruCiz(ctx, bir, oteki, (nokta) => this.#sayfada(nokta));
      }
    }
    const { acik } = this.#renkler;
    for (const balon of this.#paket.balonlar) {
      const orta = this.#sayfada(balon);
      const ton = this.#ton(balon.kume);
      const ustunde = balon === this.#ustundeBalon;
      daire(ctx, orta, Math.max(0, balon.r * olcek));
      // The ground first, so that a line that goes by does not run through the notes.
      if (balon.derinlik === 0) {
        ctx.globalAlpha = alfa;
        ctx.fillStyle = this.#yazi.zemin;
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      ctx.fillStyle = yazili(ton, (acik ? 0.09 : 0.08) * (ustunde ? 1.9 : 1) * alfa);
      ctx.fill();
      ctx.strokeStyle = yazili(ton, (ustunde ? 1 : 0.55) * alfa);
      ctx.lineWidth = balon.derinlik === 0 ? 1.5 : 1;
      ctx.stroke();
    }
  }

  #secilininBaglari(ctx: CanvasRenderingContext2D, yerler: readonly Nokta[]): void {
    const { veri, secili } = this.#girdi;
    const bakilan = this.#ustunde ?? secili;
    const bas = bakilan === null ? undefined : yerler[bakilan];
    if (bakilan === null || !bas) {
      return;
    }
    ctx.strokeStyle = yazili(this.#renkler.vurgu, 0.8);
    ctx.lineWidth = 1.5;
    for (const oteki of veri.baglar[bakilan] ?? []) {
      const son = yerler[oteki];
      if (son) {
        const [dx, dy] = [son.x - bas.x, son.y - bas.y];
        ctx.beginPath();
        ctx.moveTo(bas.x, bas.y);
        ctx.quadraticCurveTo(
          (bas.x + son.x) / 2 - dy * 0.12,
          (bas.y + son.y) / 2 + dx * 0.12,
          son.x,
          son.y,
        );
        ctx.stroke();
      }
    }
  }

  #noktalariCiz(
    ctx: CanvasRenderingContext2D,
    yerler: readonly Nokta[],
    bakilanlar: ReadonlySet<number> | null,
  ): void {
    const { veri, secili } = this.#girdi;
    const { kul, vurgu, soluk } = this.#renkler;
    const { w, h } = this.#boyut;
    yerler.forEach((yer, not) => {
      const boy = this.#boy(not);
      if (yer.x < -boy || yer.y < -boy || yer.x > w + boy || yer.y > h + boy) {
        return;
      }
      const renk = korRenk(kul, this.#ton(veri.kume[not] ?? 0), 0.45 + 0.55 * (veri.isi[not] ?? 0));
      const secilen = not === secili || not === this.#ustunde;
      daire(ctx, yer, boy);
      ctx.fillStyle = secilen
        ? yazili(vurgu, 1)
        : yazili(renk, bakilanlar && !bakilanlar.has(not) ? soluk : 1);
      ctx.fill();
      if (not === secili) {
        ctx.strokeStyle = yazili(vurgu, 0.9);
        ctx.lineWidth = 1.5;
        daire(ctx, yer, boy + 4);
        ctx.stroke();
      }
    });
  }

  /** On the upper edge of each balloon that is large enough; returns the room they take. */
  #klasorAdlari(ctx: CanvasRenderingContext2D): Kutu[] {
    const { w } = this.#boyut;
    const kutular: Kutu[] = [];
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.globalAlpha = yumusat(this.#gecis);
    for (const balon of this.#paket.balonlar) {
      const orta = this.#sayfada(balon);
      const r = balon.r * this.#bakis.olcek;
      if (r < (balon.derinlik === 0 ? 12 : 30)) {
        continue;
      }
      const ad = this.#girdi.klasorAdi(balon.kume, balon.yol, balon.derinlik);
      const sayi = String(balon.sayi);
      ctx.font = `650 ${KLASOR_BOYU}px ${this.#yazi.aile}`;
      const yazilan = kisalt(ctx, ad, Math.max(90, r * 2));
      const adGenisligi = ctx.measureText(yazilan).width;
      ctx.font = `500 ${KLASOR_BOYU - 1}px ${this.#yazi.aile}`;
      const sayiGenisligi = ctx.measureText(sayi).width;
      const kutu: Kutu = { x: orta.x, y: orta.y - r, w: adGenisligi + sayiGenisligi + 20, h: 20 };
      // One is in a balloon larger than the page: its name goes along at the top.
      if (r > w / 4) {
        kutu.y = Math.max(kutu.y, Math.min(16 + balon.derinlik * 22, orta.y));
      }
      if (kutular.some((oteki) => kesisir(kutu, oteki))) {
        continue;
      }
      kutular.push(kutu);
      const ton = this.#ton(balon.kume);
      ctx.fillStyle = this.#yazi.zemin;
      ctx.strokeStyle = yazili(ton, balon === this.#ustundeBalon ? 1 : 0.6);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(kutu.x - kutu.w / 2, kutu.y - kutu.h / 2, kutu.w, kutu.h, 6);
      ctx.fill();
      ctx.stroke();
      const sol = kutu.x - kutu.w / 2 + 7;
      ctx.textAlign = "left";
      ctx.fillStyle = yazili(this.#renkler.cizgi, 1);
      ctx.fillText(sayi, sol + adGenisligi + 6, kutu.y + 0.5);
      ctx.font = `650 ${KLASOR_BOYU}px ${this.#yazi.aile}`;
      ctx.fillStyle = this.#yazi.renk;
      ctx.fillText(yazilan, sol, kutu.y + 0.5);
      ctx.textAlign = "center";
    }
    ctx.globalAlpha = 1;
    return kutular;
  }

  /** The room of the dots on the page, so that no name lies on the dot of another note. */
  #noktaKutulari(yerler: readonly Nokta[]): Kutu[] {
    const { w, h } = this.#boyut;
    return yerler.flatMap(({ x, y }, not) => {
      const boy = this.#boy(not);
      const gorunur = x > -boy && y > -boy && x < w + boy && y < h + boy;
      return gorunur ? [{ x, y, w: boy * 2, h: boy * 2 }] : [];
    });
  }

  /** Under their dots, the important ones first, as many as fit without covering each other. */
  #notAdlari(
    ctx: CanvasRenderingContext2D,
    yerler: readonly Nokta[],
    bakilanlar: ReadonlySet<number> | null,
    dolu: Kutu[],
  ): void {
    const { veri, secili } = this.#girdi;
    const { w, h } = this.#boyut;
    const bakilan = this.#ustunde ?? secili;
    const { olcek } = this.#bakis;
    // Far away only what is looked at has a name; nearer, more and more of them.
    const yakin = this.#duzlem
      ? sinirla((olcek - 0.6) / 0.5, 0, 1)
      : sinirla(olcek / ADLI_OLCEK - 0.6, 0, 1);
    const bag = (not: number) => veri.baglar[not]?.length ?? 0;
    const onem = (not: number) =>
      (not === bakilan ? 1e6 : bakilanlar?.has(not) ? 1e3 : 0) + bag(not);
    const adaylar = yerler
      .flatMap(({ x, y }, not) =>
        x > -40 && y > -20 && x < w + 40 && y < h && (!bakilanlar || bakilanlar.has(not))
          ? [not]
          : [],
      )
      .sort((a, b) => onem(b) - onem(a) || a - b)
      .slice(0, EN_COK_NOT_ADI);
    // In a balloon a name keeps to the room its dot has.
    const enGenis = this.#duzlem ? AD_GENISLIGI.ag : Math.max(AD_GENISLIGI.enAz, olcek * 1.1);
    const enCokSatir = this.#duzlem ? 1 : 2;
    const izgara = new KutuIzgarasi(dolu);
    ctx.font = `500 ${AD_BOYU}px ${this.#yazi.aile}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.lineJoin = "round";
    ctx.strokeStyle = this.#yazi.zemin;
    ctx.fillStyle = this.#yazi.renk;
    ctx.lineWidth = 3;
    for (const not of adaylar) {
      const alfa = bakilanlar || (this.#duzlem && bag(not) >= veri.esik) ? 1 : yakin;
      const yer = yerler[not];
      if (!yer || alfa < 0.05) {
        continue;
      }
      const satirlar = satirlaraBol(ctx, veri.adlar[not] ?? "", enGenis, enCokSatir);
      const genislik = Math.max(...satirlar.map((satir) => ctx.measureText(satir).width));
      const ust = yer.y + this.#boy(not) + 3;
      const h = satirlar.length * AD_SATIRI;
      const kutu = { x: yer.x, y: ust + h / 2, w: genislik + 6, h };
      if (izgara.koy(kutu) || not === bakilan) {
        ctx.globalAlpha = alfa;
        satirlar.forEach((satir, sira) => {
          ctx.strokeText(satir, yer.x, ust + sira * AD_SATIRI);
          ctx.fillText(satir, yer.x, ust + sira * AD_SATIRI);
        });
      }
    }
    ctx.globalAlpha = 1;
  }
}

/** Each link once. */
function baglari({ baglar }: HaritaVerisi): Bag[] {
  return baglar.flatMap((bag, bir) =>
    bag.filter((oteki) => oteki > bir).map((oteki): Bag => [bir, oteki]),
  );
}

function kopruler(veri: HaritaVerisi): { a: number; b: number; sayi: number }[] {
  const sayilar = new Map<string, { a: number; b: number; sayi: number }>();
  for (const [bir, oteki] of baglari(veri)) {
    const [a = 0, b = 0] = [veri.kume[bir] ?? 0, veri.kume[oteki] ?? 0].sort((x, y) => x - y);
    if (a !== b) {
      const kopru = sayilar.get(`${a} ${b}`) ?? { a, b, sayi: 0 };
      kopru.sayi += 1;
      sayilar.set(`${a} ${b}`, kopru);
    }
  }
  return [...sayilar.values()];
}

/** From the edge of one balloon to the edge of the other, bent a little. */
function kopruCiz(
  ctx: CanvasRenderingContext2D,
  bir: Balon,
  oteki: Balon,
  sayfada: (nokta: Nokta) => Nokta,
): void {
  const [dx, dy] = [oteki.x - bir.x, oteki.y - bir.y];
  const uzak = Math.hypot(dx, dy) || 1;
  const kenar = (b: Balon, yon: number) =>
    sayfada({ x: b.x + ((yon * dx) / uzak) * b.r, y: b.y + ((yon * dy) / uzak) * b.r });
  const [bas, son] = [kenar(bir, 1), kenar(oteki, -1)];
  const orta = sayfada({
    x: (bir.x + oteki.x) / 2 - dy * 0.1,
    y: (bir.y + oteki.y) / 2 + dx * 0.1,
  });
  ctx.beginPath();
  ctx.moveTo(bas.x, bas.y);
  ctx.quadraticCurveTo(orta.x, orta.y, son.x, son.y);
  ctx.stroke();
}

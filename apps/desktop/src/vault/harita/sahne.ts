import { ara, sinirla, TAU } from "../../oda/harita/geometri";
import { KareDongusu } from "../../oda/harita/hareket";
import { Cizici, ciziciKur } from "./cizici";
import {
  type Aday,
  type EtiketIstegi,
  etiketleriKoy,
  type KonanEtiket,
  type Kutu,
  kenarNoktasi,
} from "./etiket";
import {
  BAKIS,
  EGIM_SINIRI,
  GORUNUMLER,
  type Gorunum,
  type Izdusum,
  Kamera,
  type KameraDurumu,
  sigdir,
} from "./kamera";
import { type VaultRenkleri, vaultRenkleri, yazili } from "./renkler";
import { Taneler, VURGU, yumusat } from "./taneler";
import type { HaritaVerisi } from "./veri";

/** The page's parts the scene moves; React says what they are. */
export interface SahneOgeleri {
  sahne: HTMLElement;
  /** The grains, and the lines and rings over them. */
  tuval: HTMLCanvasElement;
  ustTuval: HTMLCanvasElement;
  /** Holds a `data-sis` for each group, a soft light behind it. */
  sisler: HTMLElement;
  /** Holds a `data-kume` for each group, a `data-bant` for each band and one `data-merkez`. */
  etiketler: HTMLElement;
}

export interface SahneGirdisi {
  veri: HaritaVerisi;
  gorunum: Gorunum;
  secili: number | null;
  /** The group that is looked into. */
  odak: number | null;
  /** The notes that match the search, the best linked first; `null` without one. */
  eslesenler: readonly number[] | null;
  hareketKapali: boolean;
  /** What the pointer's label says about a note. */
  ipucu: (not: number) => string;
}

export interface SahneOlaylari {
  onSec: (not: number | null) => void;
  onKume: (kume: number) => void;
  /** How many groups have a name there is no room for. */
  onSigmayan: (sayi: number) => void;
}

const YEDEK_SAHNE = { w: 860, h: 640 };
const YEDEK_HARF = 6.4;
const EN_COK_DPR = 1.5;
const NOT_ETIKETI = 12;
const KOMSU_ADI = 6;
const ESLESEN_ADI = 8;
const KUME_BASINA_AD = 2;
const EN_COK_AD = 10;
const AZ_NOT = 100;
const SALINIM_SN = 36;
const GECIS_SN = 1.25;
const ISIN_SN = 0.24;
const YAKINLIK_SINIRI = [1, 3.2] as const;
/** Farther than this from every note, a press is on nothing. */
const TIK_YARICAPI = 12;
const TIK_KAYMASI = 4;
const YONLER: readonly (readonly [number, number])[] = [
  [0, -1],
  [0, 1],
  [1, 0],
  [-1, 0],
];

interface Surukleme {
  x: number;
  y: number;
  donus: number;
  egim: number;
  yol: number;
  kume: number | null;
}

interface AdEtiketi {
  not: number;
  yer: Izdusum;
  kutu: KonanEtiket;
}

const kesir = (x: number) => x - Math.floor(x);

function boyut(oge: HTMLElement): { w: number; h: number } {
  return {
    w: oge.offsetWidth || (oge.textContent?.length ?? 0) * YEDEK_HARF + 14,
    h: oge.offsetHeight || 20,
  };
}

function koy(oge: HTMLElement, x: number, y: number): void {
  oge.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
  oge.classList.remove("yok");
}

/** The living part of the vault's map; it draws frame by frame, without React. */
export class VaultSahnesi {
  readonly #ogeler: SahneOgeleri;
  readonly #gl: WebGLRenderingContext | null;
  readonly #ust: CanvasRenderingContext2D | null;
  readonly #dongu: KareDongusu;
  readonly #birak: (() => void)[] = [];
  #girdi: SahneGirdisi;
  #olaylar: SahneOlaylari;
  #renkler: VaultRenkleri;
  #taneler: Taneler;
  #cizici: Cizici | null = null;
  #boyut = YEDEK_SAHNE;
  #dpr = 1;
  #engeller: Kutu[] = [];

  #zaman = 3.7;
  /** Where the camera's own slow sway is, and how far the groups have turned. */
  #evre = 0;
  #donme = 0;
  /** What the user added to the camera, and where that is going. */
  #bakis = { donus: 0, egim: 0, yakinlik: 1 };
  #hedefBakis = { donus: 0, egim: 0, yakinlik: 1 };
  #kayma = { x: 0, y: 0 };

  #onceki: Gorunum;
  #gecis = 1;
  #gecisBasi: Float32Array | null = null;
  #agirliklar: Record<Gorunum, number> = { kume: 0, halka: 0, duzlem: 0 };
  #isin = 1;
  #tanelerDegisti = true;

  #kamera: Kamera | null = null;
  #ustunde: number | null = null;
  #fareIcinde = false;
  #surukleme: Surukleme | null = null;
  #kumeOgeleri: { oge: HTMLElement; w: number; h: number }[] = [];
  #adOgeleri: HTMLElement[] = [];
  #ipucuOgesi: HTMLElement;
  #kumeYuvalari: ReadonlyMap<string, number> = new Map();
  #adYuvalari: ReadonlyMap<string, number> = new Map();
  #sigmayan = 0;

  constructor(ogeler: SahneOgeleri, girdi: SahneGirdisi, olaylar: SahneOlaylari) {
    this.#ogeler = ogeler;
    this.#girdi = girdi;
    this.#olaylar = olaylar;
    this.#onceki = girdi.gorunum;
    this.#agirliklar[girdi.gorunum] = 1;
    this.#renkler = vaultRenkleri(ogeler.sahne);
    this.#taneler = new Taneler(girdi.veri, girdi.gorunum, this.#renkler);
    this.#gl = ciziciKur(ogeler.tuval);
    this.#ust = ogeler.ustTuval.getContext("2d");
    this.#ciziciyiKur();
    this.#ipucuOgesi = this.#ogeYap("vh-ipucu");
    this.#adOgeleri = Array.from({ length: NOT_ETIKETI }, () => this.#ogeYap("vh-ad"));
    this.#dongu = new KareDongusu({
      ciz: (gecenSn) => this.#kare(gecenSn),
      hareketKapali: () => this.#girdi.hareketKapali,
      gecisVar: () => this.#yolda(),
      canli: () => this.#girdi.veri.yollar.length > 0,
    });
    this.#kumeleriOku();
    this.#vurgula();
    this.#boyutla();
    this.#izle();
    this.#dinle();
  }

  /** Whether this computer can draw the map at all. */
  get cizebilir(): boolean {
    return this.#cizici !== null;
  }

  guncelle(girdi: SahneGirdisi, olaylar: SahneOlaylari): void {
    const eski = this.#girdi;
    this.#girdi = girdi;
    this.#olaylar = olaylar;
    if (eski.veri !== girdi.veri) {
      this.#yenidenKur();
    }
    if (eski.gorunum !== girdi.gorunum) {
      this.#gorunumeGec(eski.gorunum);
    }
    if (eski.secili !== girdi.secili) {
      this.#isin = girdi.hareketKapali ? 1 : 0;
      this.#ustunde = null;
      this.#adYuvalari = new Map();
    }
    this.#kumeleriOku();
    this.#vurgula();
    this.#dongu.dokun();
  }

  yakinlas(kat: number, nokta?: { x: number; y: number }): void {
    const { w, h } = this.#boyut;
    const yeni = sinirla(this.#hedefBakis.yakinlik * kat, ...YAKINLIK_SINIRI);
    if (nokta) {
      // What is under the pointer stays under it.
      const oran = yeni / this.#bakis.yakinlik;
      const [x, y] = [nokta.x - w / 2, nokta.y - h / 2];
      this.#kayma = { x: x - (x - this.#kayma.x) * oran, y: y - (y - this.#kayma.y) * oran };
      this.#bakis.yakinlik = yeni;
    }
    this.#hedefBakis.yakinlik = yeni;
    this.#dongu.dokun();
  }

  sifirla(): void {
    this.#hedefBakis = { donus: 0, egim: 0, yakinlik: 1 };
    this.#kayma = { x: 0, y: 0 };
    this.#dongu.dokun();
  }

  /** The note an arrow leads to: a linked one that way, or else the nearest. */
  komsu(yonX: number, yonY: number): number | null {
    const { veri, secili } = this.#girdi;
    const kamera = this.#kamera ?? this.#kameraKur();
    if (secili === null) {
      return veri.yollar.length > 0 ? 0 : null;
    }
    const bas = this.#taneler.ekranda(secili, this.#donme, kamera);
    const enUygun = (adaylar: readonly number[]): number | null => {
      let en: number | null = null;
      let enPuan = Number.POSITIVE_INFINITY;
      for (const aday of adaylar) {
        const yer = this.#taneler.ekranda(aday, this.#donme, kamera);
        const [dx, dy] = [yer.x - bas.x, yer.y - bas.y];
        const uzak = Math.hypot(dx, dy);
        const ileri = dx * yonX + dy * yonY;
        if (aday !== secili && ileri >= 3 && ileri / uzak >= 0.5) {
          const puan = uzak * (2 - ileri / uzak);
          if (puan < enPuan) {
            [en, enPuan] = [aday, puan];
          }
        }
      }
      return en;
    };
    return enUygun(veri.baglar[secili] ?? []) ?? enUygun(veri.yollar.map((_, not) => not));
  }

  kapat(): void {
    this.#dongu.kapat();
    this.#cizici?.kapat();
    for (const birak of this.#birak) {
      birak();
    }
    for (const oge of [this.#ipucuOgesi, ...this.#adOgeleri]) {
      oge.remove();
    }
  }

  /* What the scene is made of. */

  #ogeYap(sinif: string): HTMLElement {
    const oge = document.createElement("div");
    oge.className = `${sinif} yok`;
    oge.setAttribute("aria-hidden", "true");
    this.#ogeler.etiketler.append(oge);
    return oge;
  }

  #ciziciyiKur(): void {
    this.#cizici?.kapat();
    this.#cizici = null;
    if (this.#gl && !this.#gl.isContextLost()) {
      try {
        this.#cizici = new Cizici(this.#gl, this.#taneler, this.#renkler);
      } catch (hata) {
        // A driver that takes the canvas but not the shaders: the list still has it all.
        console.error("phoenix: the vault map cannot be drawn", hata);
      }
    }
    this.#tanelerDegisti = true;
  }

  #yenidenKur(): void {
    this.#taneler = new Taneler(this.#girdi.veri, this.#girdi.gorunum, this.#renkler);
    this.#gecis = 1;
    this.#gecisBasi = null;
    this.#ustunde = null;
    this.#ciziciyiKur();
    this.#vurgula();
  }

  /** Reads the group names' sizes once per change, so a frame never has to ask the page. */
  #kumeleriOku(): void {
    this.#kumeOgeleri = [
      ...this.#ogeler.etiketler.querySelectorAll<HTMLElement>("[data-kume]"),
    ].map((oge) => ({ oge, ...boyut(oge) }));
  }

  #vurgula(): void {
    const { veri, secili, odak, eslesenler } = this.#girdi;
    const komsular = new Set(secili === null ? [] : veri.baglar[secili]);
    const eslesen = eslesenler && new Set(eslesenler);
    this.#taneler.vurgula((not, ince) => {
      if (secili !== null) {
        if (not === secili) {
          return ince ? VURGU.komsu : VURGU.secili;
        }
        return komsular.has(not) ? VURGU.komsu : this.#renkler.soluk;
      }
      if (eslesen) {
        return eslesen.has(not) ? VURGU.komsu : this.#renkler.soluk;
      }
      return odak === null || veri.kume[not] === odak ? VURGU.tam : VURGU.kume;
    });
    this.#tanelerDegisti = true;
  }

  #gorunumeGec(eski: Gorunum): void {
    this.#gecisBasi = this.#taneler.simdikiYerler(this.#donme);
    this.#donme = 0;
    this.#onceki = eski;
    this.#gecis = 0;
    this.#hedefBakis = { donus: 0, egim: 0, yakinlik: 1 };
    this.#kayma = { x: 0, y: 0 };
    this.#kumeYuvalari = new Map();
    this.#adYuvalari = new Map();
  }

  #izle(): void {
    if (typeof ResizeObserver !== "undefined") {
      const izleyici = new ResizeObserver(() => {
        this.#boyutla();
        // Resizing clears the canvas; waiting for the next frame would flash.
        this.#ciz();
      });
      izleyici.observe(this.#ogeler.sahne);
      this.#birak.push(() => izleyici.disconnect());
    }
    const tema = new MutationObserver(() => {
      this.#renkler = vaultRenkleri(this.#ogeler.sahne);
      this.#yenidenKur();
      this.#dongu.iste();
    });
    tema.observe(document.documentElement, { attributes: true, attributeFilter: ["data-tema"] });
    this.#birak.push(() => tema.disconnect());
  }

  #boyutla(): void {
    const { sahne, tuval, ustTuval } = this.#ogeler;
    const [w, h] = [sahne.clientWidth || YEDEK_SAHNE.w, sahne.clientHeight || YEDEK_SAHNE.h];
    this.#boyut = { w, h };
    this.#dpr = Math.min(window.devicePixelRatio || 1, EN_COK_DPR);
    for (const bu of [tuval, ustTuval]) {
      bu.width = Math.round(w * this.#dpr);
      bu.height = Math.round(h * this.#dpr);
    }
    const kose = sahne.getBoundingClientRect();
    this.#engeller = [...sahne.querySelectorAll("[data-engel]")].map((oge) => {
      const yer = oge.getBoundingClientRect();
      return {
        x: yer.left - kose.left + yer.width / 2,
        y: yer.top - kose.top + yer.height / 2,
        w: yer.width,
        h: yer.height,
      };
    });
    this.#kumeYuvalari = new Map();
    this.#kumeleriOku();
  }

  /* A frame. */

  #yolda(): boolean {
    const { donus, egim, yakinlik } = this.#hedefBakis;
    const uzak = (a: number, b: number) => Math.abs(a - b) > 0.0005;
    return (
      this.#gecis < 1 ||
      this.#isin < 1 ||
      this.#surukleme !== null ||
      uzak(this.#bakis.donus, donus) ||
      uzak(this.#bakis.egim, egim) ||
      uzak(this.#bakis.yakinlik, yakinlik)
    );
  }

  #kare(gecenSn: number): void {
    if (this.#girdi.hareketKapali) {
      this.#sonaGetir();
    } else {
      this.#ilerle(gecenSn);
    }
    this.#ciz();
  }

  #sonaGetir(): void {
    const { gorunum } = this.#girdi;
    this.#bakis = { ...this.#hedefBakis };
    this.#isin = 1;
    this.#agirliklar = { kume: 0, halka: 0, duzlem: 0, [gorunum]: 1 };
    if (this.#gecis < 1) {
      this.#gecisiBitir();
    }
  }

  #gecisiBitir(): void {
    this.#gecis = 1;
    this.#gecisBasi = null;
    this.#taneler.yerlereKoy(this.#taneler.hedef(this.#girdi.gorunum));
    this.#tanelerDegisti = true;
  }

  #ilerle(gecenSn: number): void {
    const { gorunum, secili } = this.#girdi;
    const yaklas = 1 - Math.exp(-gecenSn / 0.11);
    this.#zaman += gecenSn;
    if (!this.#surukleme) {
      this.#evre += (gecenSn * TAU) / SALINIM_SN;
    }
    const { donus, egim, yakinlik } = this.#hedefBakis;
    this.#bakis = {
      donus: ara(this.#bakis.donus, donus, yaklas),
      egim: ara(this.#bakis.egim, egim, yaklas),
      yakinlik: ara(this.#bakis.yakinlik, yakinlik, yaklas),
    };
    this.#isin = Math.min(1, this.#isin + gecenSn / ISIN_SN);
    const agirlasma = 1 - Math.exp(-gecenSn / 0.14);
    for (const bu of GORUNUMLER) {
      const hedef = bu === gorunum && this.#gecis > 0.5 ? 1 : 0;
      const yeni = ara(this.#agirliklar[bu], hedef, agirlasma);
      this.#agirliklar[bu] = Math.abs(hedef - yeni) < 0.004 ? hedef : yeni;
    }
    if (this.#gecis < 1) {
      this.#gecis = Math.min(1, this.#gecis + gecenSn / GECIS_SN);
      if (this.#gecis < 1 && this.#gecisBasi) {
        const yer = this.#taneler.yerlesim(gorunum);
        const son = this.#taneler.hedef(gorunum);
        this.#taneler.aradaKoy(this.#gecisBasi, son, this.#gecis, yer.uzaklik * 0.1);
        this.#tanelerDegisti = true;
      } else {
        this.#gecisiBitir();
      }
    } else if (gorunum === "kume" && !this.#surukleme && secili === null) {
      this.#donme += gecenSn * 0.09 * (this.#fareIcinde ? 0.25 : 1);
    }
  }

  #kameraDurumu(gorunum: Gorunum): KameraDurumu {
    const { w, h } = this.#boyut;
    const bakis = BAKIS[gorunum];
    const salinim = this.#girdi.hareketKapali ? 0 : 1;
    const egim = sinirla(
      bakis.egim + salinim * 0.04 * Math.sin(2 * this.#evre + 0.6) + this.#bakis.egim,
      ...EGIM_SINIRI,
    );
    const donus = bakis.donus + salinim * 0.16 * Math.sin(this.#evre) + this.#bakis.donus;
    return sigdir(this.#taneler.yerlesim(gorunum), gorunum, donus, egim, w, h);
  }

  #kameraKur(): Kamera {
    const { w, h } = this.#boyut;
    let durum = this.#kameraDurumu(this.#girdi.gorunum);
    if (this.#gecis < 1) {
      const eski = this.#kameraDurumu(this.#onceki);
      const e = yumusat(this.#gecis);
      const arada = (ad: keyof KameraDurumu) => ara(eski[ad], durum[ad], e);
      durum = {
        donus: arada("donus"),
        egim: arada("egim"),
        uzaklik: arada("uzaklik"),
        bakisY: arada("bakisY"),
        odak: arada("odak"),
        kaymaX: arada("kaymaX"),
        kaymaY: arada("kaymaY"),
      };
    }
    const { yakinlik } = this.#bakis;
    const [enCokX, enCokY] = [((yakinlik - 1) * w) / 2, ((yakinlik - 1) * h) / 2];
    this.#kayma = {
      x: sinirla(this.#kayma.x, -enCokX, enCokX),
      y: sinirla(this.#kayma.y, -enCokY, enCokY),
    };
    return new Kamera(durum, w, h, yakinlik, this.#kayma);
  }

  #ciz(): void {
    const { w, h } = this.#boyut;
    const { secili, odak, eslesenler, hareketKapali, veri } = this.#girdi;
    const kamera = this.#kameraKur();
    this.#kamera = kamera;
    const durulan = this.#gecis >= 1;
    const dalgin = secili !== null || eslesenler !== null;
    const kivilcim = durulan && !hareketKapali;
    if (kivilcim) {
      this.#taneler.kivilcimlariYaz(this.#zaman, this.#donme, kamera.uzaklik);
    }
    this.#cizici?.ciz({
      kamera,
      zaman: this.#zaman,
      donme: this.#donme,
      piksel: this.#dpr * sinirla(Math.min(w, h) / 850, 0.6, 1.5) * Math.sqrt(this.#bakis.yakinlik),
      agirliklar: this.#agirliklar,
      zeminGucu: dalgin ? 0.35 : 1,
      demetGucu: durulan ? this.#agirliklar.kume * (dalgin ? 0.25 : odak ? 0.4 : 1) : 0,
      kivilcim,
      tanelerDegisti: this.#tanelerDegisti,
    });
    this.#tanelerDegisti = false;
    this.#sisleriKoy(kamera, dalgin);
    const yazilar = durulan && veri.yollar.length > 0;
    const konanlar = this.#kumeAdlariniKoy(kamera, yazilar);
    const adlar = this.#notAdlariniKoy(kamera, yazilar, [...konanlar.values()]);
    this.#ustuCiz(kamera, yazilar, konanlar, adlar);
  }

  #sisleriKoy(kamera: Kamera, dalgin: boolean): void {
    const duz = this.#agirliklar.duzlem > this.#agirliklar.kume;
    const gorunum = duz ? "duzlem" : "kume";
    const alfa = this.#agirliklar[gorunum] * (dalgin ? 0.3 : 1);
    const { kumeler } = this.#taneler.yerlesim(gorunum);
    const basik = duz ? Math.sin(kamera.egim) : 1;
    for (const oge of this.#ogeler.sisler.querySelectorAll<HTMLElement>("[data-sis]")) {
      const kume = kumeler[Number(oge.dataset.sis)];
      oge.style.opacity = kume && alfa >= 0.01 ? alfa.toFixed(2) : "0";
      if (kume && alfa >= 0.01) {
        const yer = kamera.gor(kume.x, kume.ortaY, kume.z);
        const olcek = (kume.yaricap * 1.9 * yer.olcek) / 100;
        oge.style.transform = `translate(${(yer.x - 100).toFixed(1)}px, ${(yer.y - 100).toFixed(1)}px) scale(${olcek.toFixed(3)}, ${(olcek * basik).toFixed(3)})`;
      }
    }
  }

  get #alan() {
    return { sol: 6, ust: 6, sag: this.#boyut.w - 6, alt: this.#boyut.h - 6 };
  }

  #bantlariKoy(kamera: Kamera, gorunur: boolean): Kutu[] {
    const { gorunum } = this.#girdi;
    const yer = this.#taneler.yerlesim(gorunum);
    const kutular: Kutu[] = [];
    for (const oge of this.#ogeler.etiketler.querySelectorAll<HTMLElement>("[data-bant]")) {
      const bant = yer.bantlar[Number(oge.dataset.bant)];
      oge.classList.toggle("yok", !gorunur || !bant);
      if (gorunur && bant) {
        const { x, y } = kamera.gor(...bant.yer);
        const { w, h } = boyut(oge);
        koy(oge, x - w / 2, y - h / 2);
        kutular.push({ x, y, w, h });
      }
    }
    const merkez = this.#ogeler.etiketler.querySelector<HTMLElement>("[data-merkez]");
    merkez?.classList.toggle("yok", !gorunur || !yer.kure);
    if (merkez && gorunur && yer.kure) {
      const alt = kamera.gor(0, yer.kure.y - yer.kure.yaricap, 0);
      koy(merkez, alt.x - boyut(merkez).w / 2, alt.y + 5);
    }
    return kutular;
  }

  #kumeAdaylari(sira: number, kamera: Kamera): Aday[] {
    const { gorunum } = this.#girdi;
    const kume = this.#taneler.yerlesim(gorunum).kumeler[sira];
    if (!kume) {
      return [];
    }
    const isaret = kamera.gor(...kume.isaret);
    if (gorunum === "halka") {
      const orta = kamera.gor(0, 0, 0);
      const [dx, dy] = [isaret.x - orta.x, isaret.y - orta.y];
      const uzak = Math.hypot(dx, dy) || 1;
      const { x, y } = isaret;
      return [
        { x, y, yonX: dx / uzak, yonY: dy / uzak },
        { x, y, yonX: 0, yonY: dy < 0 ? -1 : 1 },
        { x, y, yonX: dx < 0 ? -1 : 1, yonY: 0 },
      ];
    }
    if (gorunum === "duzlem") {
      const { x, y } = isaret;
      return [
        { x, y: y + 8, yonX: 0, yonY: -1 },
        { x, y, yonX: 1, yonY: 0 },
        { x, y, yonX: -1, yonY: 0 },
      ];
    }
    const taban = kamera.gor(kume.x, 0, kume.z);
    const altKenar = taban.y + kume.yaricap * taban.olcek * Math.sin(kamera.egim);
    return [
      { x: isaret.x, y: isaret.y, yonX: 0, yonY: -1 },
      { x: taban.x, y: altKenar, yonX: 0, yonY: 1 },
    ];
  }

  #kumeAdlariniKoy(kamera: Kamera, gorunur: boolean): Map<string, KonanEtiket> {
    const { veri, odak, secili } = this.#girdi;
    const engeller = [...this.#engeller, ...this.#bantlariKoy(kamera, gorunur)];
    const konanlar = gorunur
      ? etiketleriKoy(
          this.#kumeOgeleri.map(({ w, h }, sira) => ({
            kimlik: String(sira),
            w,
            h,
            oncelik: veri.kumeler[sira]?.notlar.length ?? 0,
            adaylar: this.#kumeAdaylari(sira, kamera),
          })),
          this.#alan,
          engeller,
          this.#kumeYuvalari,
        )
      : new Map<string, KonanEtiket>();
    this.#kumeOgeleri.forEach(({ oge }, sira) => {
      const yer = konanlar.get(String(sira));
      // The button stays for the keyboard and for screen readers; the list has it too.
      oge.classList.toggle("yok", !yer);
      const isaretli = sira === odak || (secili !== null && veri.kume[secili] === sira);
      oge.classList.toggle("on", isaretli);
      if (yer) {
        koy(oge, yer.x - yer.w / 2, yer.y - yer.h / 2);
      }
    });
    if (gorunur) {
      this.#kumeYuvalari = new Map([...konanlar].map(([kimlik, { yuva }]) => [kimlik, yuva]));
      const sigmayan = this.#kumeOgeleri.length - konanlar.size;
      if (sigmayan !== this.#sigmayan) {
        this.#sigmayan = sigmayan;
        this.#olaylar.onSigmayan(sigmayan);
      }
    }
    return konanlar;
  }

  /** The notes that carry their name now, the most important first. */
  #adlilar(kamera: Kamera): { not: number; yon?: readonly [number, number] }[] {
    const { veri, secili, eslesenler, odak, gorunum } = this.#girdi;
    const enBagli = (notlar: readonly number[]) =>
      [...notlar].sort(
        (a, b) => (veri.baglar[b]?.length ?? 0) - (veri.baglar[a]?.length ?? 0) || a - b,
      );
    if (secili !== null) {
      const bas = this.#taneler.ekranda(secili, this.#donme, kamera);
      const komsular = enBagli(veri.baglar[secili] ?? []).slice(0, KOMSU_ADI);
      return [
        { not: secili },
        ...komsular.map((not) => {
          const yer = this.#taneler.ekranda(not, this.#donme, kamera);
          const [dx, dy] = [yer.x - bas.x, yer.y - bas.y];
          const uzak = Math.hypot(dx, dy);
          return uzak > 30 ? { not, yon: [dx / uzak, dy / uzak] as const } : { not };
        }),
      ];
    }
    if (eslesenler) {
      return eslesenler.slice(0, ESLESEN_ADI).map((not) => ({ not }));
    }
    if (odak === null && (gorunum === "duzlem" || veri.yollar.length <= AZ_NOT)) {
      const secilenler = veri.kumeler.flatMap(({ notlar }) =>
        enBagli(notlar).slice(0, KUME_BASINA_AD),
      );
      return enBagli(secilenler)
        .slice(0, EN_COK_AD)
        .map((not) => ({ not }));
    }
    return [];
  }

  #notAdlariniKoy(kamera: Kamera, gorunur: boolean, dolu: readonly Kutu[]): AdEtiketi[] {
    const { veri, secili } = this.#girdi;
    const adlilar = gorunur ? this.#adlilar(kamera) : [];
    const yerler = adlilar.map(({ not }) => this.#taneler.ekranda(not, this.#donme, kamera));
    const istekler = adlilar.map(({ not, yon }, sira): EtiketIstegi => {
      const oge = this.#adOgeleri[sira];
      const ad = veri.adlar[not] ?? "";
      if (oge && oge.textContent !== ad) {
        oge.textContent = ad;
      }
      const { x = 0, y = 0 } = yerler[sira] ?? {};
      const yonler = yon ? [yon, ...YONLER] : YONLER;
      return {
        kimlik: String(not),
        ...(oge ? boyut(oge) : { w: 0, h: 0 }),
        oncelik: adlilar.length - sira,
        adaylar: yonler.map(([yonX, yonY]) => ({ x, y, yonX, yonY })),
      };
    });
    const engeller = [...this.#engeller, ...dolu];
    const konanlar = etiketleriKoy(istekler, this.#alan, engeller, this.#adYuvalari);
    this.#adYuvalari = new Map([...konanlar].map(([kimlik, { yuva }]) => [kimlik, yuva]));
    const adlar: AdEtiketi[] = [];
    this.#adOgeleri.forEach((oge, sira) => {
      const not = adlilar[sira]?.not;
      const kutu = konanlar.get(String(not));
      const yer = yerler[sira];
      oge.classList.toggle("yok", !kutu);
      oge.classList.toggle("sec", not === secili);
      if (kutu && yer && not !== undefined) {
        koy(oge, kutu.x - kutu.w / 2, kutu.y - kutu.h / 2);
        adlar.push({ not, yer, kutu });
      }
    });
    this.#ipucunuKoy(kamera, gorunur);
    return adlar;
  }

  #ipucunuKoy(kamera: Kamera, gorunur: boolean): void {
    const oge = this.#ipucuOgesi;
    const not = this.#ustunde;
    const acik = gorunur && not !== null && not !== this.#girdi.secili;
    oge.classList.toggle("yok", !acik);
    if (acik) {
      const metin = this.#girdi.ipucu(not);
      if (oge.textContent !== metin) {
        oge.textContent = metin;
      }
      const yer = this.#taneler.ekranda(not, this.#donme, kamera);
      const { w, h } = boyut(oge);
      const ustte = yer.y - h - 14 > 6;
      koy(
        oge,
        sinirla(yer.x - w / 2, 6, Math.max(6, this.#boyut.w - w - 6)),
        ustte ? yer.y - h - 12 : yer.y + 12,
      );
    }
  }

  /** The leader lines, and the light from a note to those it is linked with. */
  #ustuCiz(
    kamera: Kamera,
    gorunur: boolean,
    konanlar: ReadonlyMap<string, KonanEtiket>,
    adlar: readonly AdEtiketi[],
  ): void {
    const ctx = this.#ust;
    if (!ctx) {
      return;
    }
    const { isil, cizgi } = this.#renkler;
    ctx.setTransform(this.#dpr, 0, 0, this.#dpr, 0, 0);
    ctx.clearRect(0, 0, this.#boyut.w, this.#boyut.h);
    if (!gorunur) {
      return;
    }
    ctx.lineWidth = 1;
    ctx.strokeStyle = yazili(cizgi, isil ? 0.55 : 0.6);
    ctx.fillStyle = ctx.strokeStyle;
    for (const kutu of konanlar.values()) {
      dogru(ctx, [kutu.cipaX, kutu.cipaY], kenarNoktasi(kutu, kutu.cipaX, kutu.cipaY));
      daire(ctx, kutu.cipaX, kutu.cipaY, 1.5);
      ctx.fill();
    }
    for (const { yer, kutu } of adlar) {
      dogru(ctx, [yer.x, yer.y], kenarNoktasi(kutu, yer.x, yer.y));
    }
    const { secili } = this.#girdi;
    const bakilan = secili ?? this.#ustunde;
    if (bakilan !== null) {
      this.#baglariCiz(ctx, kamera, bakilan, bakilan === secili);
    }
    if (secili !== null && this.#ustunde !== null && this.#ustunde !== secili) {
      const yer = this.#taneler.ekranda(this.#ustunde, this.#donme, kamera);
      ctx.strokeStyle = yazili(this.#renkler.isin, 0.95);
      ctx.lineWidth = 1.3;
      daire(ctx, yer.x, yer.y, 6);
      ctx.stroke();
    }
  }

  #baglariCiz(ctx: CanvasRenderingContext2D, kamera: Kamera, not: number, guclu: boolean): void {
    const { isil, isin, vurgu } = this.#renkler;
    const { veri, gorunum, hareketKapali } = this.#girdi;
    const bas = this.#taneler.ekranda(not, this.#donme, kamera);
    const uzanma = guclu ? yumusat(this.#isin) : 1;
    const kat = guclu ? 1 : 0.45;
    const isikli = (son: { x: number; y: number }, ilkRenk: string, sonRenk: string) => {
      const gecis = ctx.createLinearGradient(bas.x, bas.y, son.x, son.y);
      gecis.addColorStop(0, ilkRenk);
      gecis.addColorStop(1, sonRenk);
      return gecis;
    };
    const uca = (son: { x: number; y: number }): [number, number] => [
      ara(bas.x, son.x, uzanma),
      ara(bas.y, son.y, uzanma),
    ];
    ctx.globalCompositeOperation = isil ? "lighter" : "source-over";
    ctx.lineCap = "round";
    const { kure } = this.#taneler.yerlesim(gorunum);
    if (kure) {
      const merkez = kamera.gor(0, kure.y, 0);
      ctx.strokeStyle = isikli(merkez, yazili(isin, 0.9 * kat), yazili(vurgu, 0.9 * kat));
      ctx.lineWidth = guclu ? 1.6 : 1;
      dogru(ctx, [bas.x, bas.y], uca(merkez));
    }
    (veri.baglar[not] ?? []).forEach((oteki, sira) => {
      const son = this.#taneler.ekranda(oteki, this.#donme, kamera);
      const ton = this.#taneler.ton(oteki);
      if (isil && guclu) {
        ctx.strokeStyle = yazili(isin, 0.14);
        ctx.lineWidth = 4;
        dogru(ctx, [bas.x, bas.y], uca(son));
      }
      ctx.strokeStyle = isikli(son, yazili(isin, kat), yazili(ton, (isil ? 0.6 : 0.8) * kat));
      ctx.lineWidth = guclu ? 1.5 : 1;
      dogru(ctx, [bas.x, bas.y], uca(son));
      if (guclu && uzanma >= 1) {
        ctx.strokeStyle = yazili(ton, 1);
        ctx.lineWidth = 1.2;
        daire(ctx, son.x, son.y, 5);
        ctx.stroke();
        if (!hareketKapali) {
          const yol = kesir(this.#zaman * 0.42 + sira * 0.37);
          ctx.fillStyle = yazili(isin, (1 - yol) * 0.95);
          daire(ctx, ara(bas.x, son.x, yol), ara(bas.y, son.y, yol), 2);
          ctx.fill();
        }
      }
    });
    ctx.globalCompositeOperation = "source-over";
    const boy = Math.max(4, this.#taneler.boy(not) * 0.9);
    ctx.strokeStyle = yazili(isin, 1);
    ctx.lineWidth = guclu ? 1.6 : 1.3;
    daire(ctx, bas.x, bas.y, boy + 3);
    ctx.stroke();
    if (guclu) {
      ctx.strokeStyle = yazili(isin, 0.45);
      ctx.lineWidth = 1;
      const nefes = hareketKapali ? 0 : 2 * Math.sin(this.#zaman * 2.4);
      daire(ctx, bas.x, bas.y, boy + 9 + nefes);
      ctx.stroke();
    }
  }

  /* The pointer: it turns the scene, names what it is on, and chooses it. */

  #dinle(): void {
    const { sahne, tuval } = this.#ogeler;
    const dinle = <T extends keyof HTMLElementEventMap>(
      oge: HTMLElement,
      tur: T,
      is: (olay: HTMLElementEventMap[T]) => void,
      secenek?: AddEventListenerOptions,
    ) => {
      oge.addEventListener(tur, is, secenek);
      this.#birak.push(() => oge.removeEventListener(tur, is, secenek));
    };
    dinle(sahne, "pointerdown", this.#basildi);
    dinle(sahne, "pointermove", this.#gezdi);
    dinle(sahne, "pointerup", this.#birakildi);
    dinle(sahne, "pointercancel", () => this.#suruklemeyiBirak());
    dinle(sahne, "pointerleave", () => {
      this.#fareIcinde = false;
      this.#ustundeAyarla(null);
      this.#dongu.dokun();
    });
    dinle(
      sahne,
      "wheel",
      (olay) => {
        olay.preventDefault();
        this.yakinlas(Math.exp(-olay.deltaY * 0.0016), this.#yerel(olay));
      },
      { passive: false },
    );
    dinle(sahne, "dblclick", (olay) => {
      if (!denetimde(olay)) {
        this.sifirla();
      }
    });
    // The card can take the drawing away, as when the computer slept.
    const kayboldu = (olay: Event) => olay.preventDefault();
    const dondu = () => {
      this.#cizici = null;
      this.#ciziciyiKur();
      this.#dongu.iste();
    };
    tuval.addEventListener("webglcontextlost", kayboldu);
    tuval.addEventListener("webglcontextrestored", dondu);
    this.#birak.push(() => {
      tuval.removeEventListener("webglcontextlost", kayboldu);
      tuval.removeEventListener("webglcontextrestored", dondu);
    });
  }

  #yerel(olay: MouseEvent): { x: number; y: number } {
    const kose = this.#ogeler.sahne.getBoundingClientRect();
    return { x: olay.clientX - kose.left, y: olay.clientY - kose.top };
  }

  #basildi = (olay: PointerEvent) => {
    if (olay.button !== 0 || denetimde(olay)) {
      return;
    }
    const kume = olay.target instanceof Element ? olay.target.closest("[data-kume]") : null;
    const { donus, egim } = this.#hedefBakis;
    this.#surukleme = {
      ...this.#yerel(olay),
      donus,
      egim,
      yol: 0,
      kume: kume instanceof HTMLElement ? Number(kume.dataset.kume) : null,
    };
    // A group's name is a button of its own; taking the pointer would take its click.
    if (!kume) {
      this.#ogeler.sahne.setPointerCapture?.(olay.pointerId);
    }
    this.#dongu.dokun();
  };

  #gezdi = (olay: PointerEvent) => {
    const nokta = this.#yerel(olay);
    this.#fareIcinde = true;
    const surukleme = this.#surukleme;
    if (surukleme) {
      const [dx, dy] = [nokta.x - surukleme.x, nokta.y - surukleme.y];
      surukleme.yol = Math.max(surukleme.yol, Math.abs(dx) + Math.abs(dy));
      if (surukleme.yol > TIK_KAYMASI) {
        const { aralik, egim } = BAKIS[this.#girdi.gorunum];
        const [enAz, enCok] = EGIM_SINIRI;
        this.#hedefBakis.donus = sinirla(surukleme.donus - dx * 0.006, -aralik, aralik);
        this.#hedefBakis.egim = sinirla(surukleme.egim + dy * 0.005, enAz - egim, enCok - egim);
        this.#bakis = { ...this.#hedefBakis, yakinlik: this.#bakis.yakinlik };
        this.#ogeler.sahne.classList.add("tutuyor");
      }
    } else if (this.#gecis >= 1) {
      this.#ustundeAyarla(denetimde(olay) ? null : this.#enYakin(nokta));
    }
    this.#dongu.dokun();
  };

  #birakildi = (olay: PointerEvent) => {
    const surukleme = this.#surukleme;
    this.#suruklemeyiBirak();
    if (surukleme && surukleme.yol <= TIK_KAYMASI && surukleme.kume === null) {
      this.#olaylar.onSec(this.#enYakin(this.#yerel(olay)));
    }
  };

  #suruklemeyiBirak(): void {
    this.#surukleme = null;
    this.#ogeler.sahne.classList.remove("tutuyor");
    this.#dongu.dokun();
  }

  #ustundeAyarla(not: number | null): void {
    this.#ustunde = not;
    this.#ogeler.sahne.classList.toggle("basilir", not !== null);
  }

  #enYakin(nokta: { x: number; y: number }): number | null {
    const kamera = this.#kamera;
    if (!kamera) {
      return null;
    }
    let en: number | null = null;
    let enUzak = TIK_YARICAPI ** 2;
    for (let not = 0; not < this.#girdi.veri.yollar.length; not++) {
      const yer = this.#taneler.ekranda(not, this.#donme, kamera);
      let uzak = (yer.x - nokta.x) ** 2 + (yer.y - nokta.y) ** 2;
      if (this.#taneler.gucu(not) < 0.5) {
        // One that is dimmed gives way to one that is looked at.
        uzak = uzak * 2.5 + 16;
      }
      if (uzak < enUzak) {
        [en, enUzak] = [not, uzak];
      }
    }
    return en;
  }
}

/** Whether the pointer is on one of the scene's own controls. */
function denetimde(olay: MouseEvent): boolean {
  return olay.target instanceof Element && olay.target.closest("[data-engel], .vh-bos") !== null;
}

function dogru(
  ctx: CanvasRenderingContext2D,
  bas: readonly [number, number],
  son: readonly [number, number],
): void {
  ctx.beginPath();
  ctx.moveTo(...bas);
  ctx.lineTo(...son);
  ctx.stroke();
}

function daire(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
}

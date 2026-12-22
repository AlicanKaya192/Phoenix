import type { Devir } from "../ekip";
import { type Hedefler, resmiCiz, type Ustunde } from "./cizim";
import {
  aciFarki,
  DERINLIK,
  EGILME,
  type Geometri,
  geometri,
  type Kamera,
  kamera,
  type Nokta,
  sinirla,
} from "./geometri";
import { type Bakis, type Hareket, hareketsiz, ilerlet, KareDongusu, yolda } from "./hareket";
import type { HaritaProjesi } from "./haritaVerisi";
import { type Renkler, renkleriOku } from "./renkler";
import { type Boyut, type EtiketYeri, kimlikler, yerlesim } from "./yerlesim";

/** The page's parts the scene moves; what they say is React's. */
export interface SahneOgeleri {
  sahne: HTMLElement;
  tuval: HTMLCanvasElement;
  etiketler: HTMLElement;
  devAd: HTMLElement;
  logo: HTMLElement;
  gobekYazisi: HTMLElement;
  dosyaAdi: HTMLElement;
}

/** What the scene shows; the component sends it after every change. */
export interface SahneGirdisi {
  projeler: readonly HaritaProjesi[];
  devirler: readonly Devir[];
  yogunluk: ReadonlyMap<string, readonly number[]>;
  durduruldu: boolean;
  hareketKapali: boolean;
  odak: string | null;
  /** The open project is, or is becoming, the whole picture. */
  acik: boolean;
  panelAcik: boolean;
  secili: string | null;
  imlec: string | null;
}

export interface SahneOlaylari {
  onAjan: (kimlik: string) => void;
  onProje: (anahtar: string) => void;
  onBosluk: () => void;
  onUstunde: (ajan: string | null, proje: string | null) => void;
  /** The scene is the wheel again. */
  onCarkaVarildi: () => void;
  /** The projects' names beside the wheel came into sight or left it. */
  onKunyeler: (gorunur: boolean) => void;
  /** How many agents and projects have a name there is no room for. */
  onGizliAd: (sayi: number) => void;
}

interface Etiket extends Boyut {
  oge: HTMLElement;
}

// What the page measures as before it is laid out, and in tests.
const YEDEK_SAHNE = { w: 1200, h: 700 };
const YEDEK_HARF = 6.4;
const PANEL_GENISLIGI = 364;
const PANEL_PAYI = 0.4;
const EN_COK_DPR = 2;
const HICBIRI: Ustunde = { ajan: null, proje: null, dosya: null };
const DURAN_BAKIS: Bakis = { egim: 0, sapma: 0 };

function boyutu(oge: HTMLElement): Boyut {
  return {
    w: oge.offsetWidth || (oge.textContent?.length ?? 0) * YEDEK_HARF + 22,
    h: oge.offsetHeight || 22,
  };
}

function tasi(oge: HTMLElement, x: number, y: number, olcek = 1): void {
  const buyutme = olcek === 1 ? "" : ` scale(${olcek.toFixed(4)})`;
  oge.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)${buyutme}`;
}

/**
 * The living part of the team map: it draws the canvas and moves the texts over
 * it, frame by frame, without going through React.
 */
export class HaritaSahnesi {
  readonly #ogeler: SahneOgeleri;
  readonly #ctx: CanvasRenderingContext2D | null;
  readonly #dongu: KareDongusu;
  readonly #gozlemciler: { disconnect: () => void }[] = [];
  #girdi: SahneGirdisi;
  #olaylar: SahneOlaylari;
  #renkler: Renkler;
  #boyut = YEDEK_SAHNE;
  #dpr = 1;
  #hareket: Hareket;
  #bakis = DURAN_BAKIS;
  #ustunde = HICBIRI;
  #etiketler = new Map<string, Etiket>();
  #devAdBoyu: { anahtar: string; w: number } = { anahtar: "", w: 0 };
  #gobekBoyu: Boyut = { w: 0, h: 0 };
  #hedefler: Hedefler = { dugumler: new Map(), dosyalar: [] };
  #son: { g: Geometri; k: Kamera } | null = null;
  #kunyelerGorunur: boolean;
  #gizliAd = 0;
  /** Where the texts were in the last frame; forgotten when more than the tilt changes. */
  #yerSiralari: ReadonlyMap<string, number> = new Map();

  constructor(ogeler: SahneOgeleri, girdi: SahneGirdisi, olaylar: SahneOlaylari) {
    this.#ogeler = ogeler;
    this.#ctx = ogeler.tuval.getContext("2d");
    this.#girdi = girdi;
    this.#olaylar = olaylar;
    this.#renkler = renkleriOku(ogeler.sahne);
    // What is open from the start does not slide into place.
    this.#hareket = hareketsiz(
      { tau: 0, panel: 0, egim: 0, sapma: 0, zaman: 0 },
      { acik: girdi.acik, panel: girdi.panelAcik },
    );
    this.#kunyelerGorunur = !girdi.acik;
    this.#dongu = new KareDongusu({
      ciz: (gecenSn) => this.#kare(gecenSn),
      hareketKapali: () => this.#girdi.hareketKapali,
      gecisVar: () => yolda(this.#hareket, this.#hedef(), this.#bakis),
      canli: () => this.#canli(),
    });
    this.#boyutla();
    this.#izle();
    this.#dinle();
  }

  /** New content or a new choice. */
  guncelle(girdi: SahneGirdisi, olaylar: SahneOlaylari): void {
    this.#olaylar = olaylar;
    this.#girdi = girdi;
    if (girdi.odak === null) {
      this.#hareket = { ...this.#hareket, tau: 0 };
    }
    this.#yerSiralari = new Map();
    this.#etiketleriOku();
    this.#dongu.iste();
  }

  kapat(): void {
    this.#dongu.kapat();
    for (const gozlemci of this.#gozlemciler) {
      gozlemci.disconnect();
    }
    const { sahne, tuval } = this.#ogeler;
    sahne.removeEventListener("pointermove", this.#fareGezdi);
    sahne.removeEventListener("pointerleave", this.#fareCikti);
    tuval.removeEventListener("click", this.#basildi);
  }

  #hedef() {
    return { acik: this.#girdi.acik, panel: this.#girdi.panelAcik };
  }

  #canli(): boolean {
    const { projeler, devirler, durduruldu } = this.#girdi;
    return (
      (!durduruldu && devirler.some((devir) => devir.hal === "yolda")) ||
      projeler.some((proje) =>
        proje.ajanlar.some((ajan) => ajan.durum === "calisiyor" || ajan.durum === "izin"),
      )
    );
  }

  /* What changes around the scene: its size, the theme and the fonts. */

  #izle(): void {
    if (typeof ResizeObserver !== "undefined") {
      const boyut = new ResizeObserver(() => {
        this.#boyutla();
        // Resizing clears the canvas; waiting for the next frame would flash.
        this.#ciz();
      });
      boyut.observe(this.#ogeler.sahne);
      this.#gozlemciler.push(boyut);
    }
    const tema = new MutationObserver(() => {
      this.#renkler = renkleriOku(this.#ogeler.sahne);
      this.#dongu.iste();
    });
    tema.observe(document.documentElement, { attributes: true, attributeFilter: ["data-tema"] });
    this.#gozlemciler.push(tema);
    let acik = true;
    this.#gozlemciler.push({
      disconnect: () => {
        acik = false;
      },
    });
    void document.fonts?.ready.then(() => {
      if (acik) {
        this.#etiketleriOku();
        this.#dongu.iste();
      }
    });
  }

  #boyutla(): void {
    const { sahne, tuval } = this.#ogeler;
    this.#boyut = {
      w: sahne.clientWidth || YEDEK_SAHNE.w,
      h: sahne.clientHeight || YEDEK_SAHNE.h,
    };
    this.#dpr = Math.min(window.devicePixelRatio || 1, EN_COK_DPR);
    tuval.width = Math.round(this.#boyut.w * this.#dpr);
    tuval.height = Math.round(this.#boyut.h * this.#dpr);
  }

  /** Reads every text's size once per change, so a frame never has to ask the page. */
  #etiketleriOku(): void {
    this.#etiketler = new Map();
    for (const oge of this.#ogeler.etiketler.querySelectorAll<HTMLElement>("[data-etiket]")) {
      this.#etiketler.set(oge.dataset.etiket ?? "", { oge, ...boyutu(oge) });
    }
    this.#gobekBoyu = boyutu(this.#ogeler.gobekYazisi);
    this.#devAdBoyu = { anahtar: "", w: 0 };
  }

  /* A frame. */

  #kare(gecenSn: number): void {
    const hedef = this.#hedef();
    this.#hareket = this.#girdi.hareketKapali
      ? hareketsiz(this.#hareket, hedef)
      : ilerlet(this.#hareket, hedef, this.#bakis, gecenSn);
    this.#ciz();
    if (this.#hareket.tau === 0 && this.#girdi.odak !== null && !hedef.acik) {
      this.#olaylar.onCarkaVarildi();
    }
  }

  #ciz(): void {
    const { w, h } = this.#boyut;
    const { projeler, odak } = this.#girdi;
    const sag = this.#hareket.panel * Math.min(PANEL_GENISLIGI, w * PANEL_PAYI);
    const g = geometri(projeler, odak, this.#hareket.tau, { w, h, sag });
    const k = kamera(g.egim + this.#hareket.egim, this.#hareket.sapma, {
      x: g.genislik / 2,
      y: h / 2,
    });
    this.#son = { g, k };
    if (this.#ctx) {
      this.#ctx.setTransform(this.#dpr, 0, 0, this.#dpr, 0, 0);
      this.#ctx.clearRect(0, 0, w, h);
      this.#hedefler = resmiCiz(this.#ctx, {
        ...this.#girdi,
        geometri: g,
        kamera: k,
        renkler: this.#renkler,
        duragan: this.#girdi.hareketKapali,
        zaman: this.#hareket.zaman,
        ustunde: this.#ustunde,
      });
    }
    this.#devAdiKoy(g, k);
    this.#gobegiKoy(g, k);
    this.#etiketleriKoy(g, k);
    this.#dosyaAdiniKoy();
    this.#bildir(g);
  }

  #bildir(g: Geometri): void {
    const gorunur = g.kunyeAlfa > 0;
    if (gorunur !== this.#kunyelerGorunur) {
      this.#kunyelerGorunur = gorunur;
      this.#olaylar.onKunyeler(gorunur);
    }
  }

  #devAdiKoy(g: Geometri, k: Kamera): void {
    const oge = this.#ogeler.devAd;
    const ad = g.devAd;
    oge.style.visibility = ad && ad.alfa > 0.01 ? "visible" : "hidden";
    if (!ad) {
      return;
    }
    const boy = Math.round(ad.boy);
    const anahtar = `${ad.metin}|${boy}`;
    if (this.#devAdBoyu.anahtar !== anahtar) {
      oge.textContent = ad.metin;
      oge.style.fontSize = `${boy}px`;
      this.#devAdBoyu = { anahtar, w: boyutu(oge).w };
    }
    const q = k(ad, DERINLIK.ad);
    const olcek = ad.olcek * q.s;
    tasi(oge, q.x - (this.#devAdBoyu.w * olcek) / 2, q.y - (boy * olcek) / 2, olcek);
    oge.style.opacity = ad.alfa.toFixed(3);
  }

  #gobegiKoy(g: Geometri, k: Kamera): void {
    const { logo, gobekYazisi } = this.#ogeler;
    const merkez = k(g.merkez, 20);
    const R = g.gobekR * merkez.s;
    const boy = R * 1.3;
    logo.style.width = `${boy.toFixed(1)}px`;
    logo.style.height = `${boy.toFixed(1)}px`;
    tasi(logo, merkez.x - boy / 2, merkez.y - boy * 0.52);
    const alfa = g.devAd ? sinirla((g.e - 0.6) / 0.4, 0, 1) : 0;
    gobekYazisi.style.visibility = alfa > 0.02 ? "visible" : "hidden";
    gobekYazisi.style.opacity = alfa.toFixed(2);
    tasi(gobekYazisi, Math.round(merkez.x - this.#gobekBoyu.w / 2), Math.round(merkez.y + R + 12));
  }

  #etiketleriKoy(g: Geometri, k: Kamera): void {
    const { projeler, devirler, secili, imlec, hareketKapali } = this.#girdi;
    const { yerler, gizliler, secilenler } = yerlesim({
      ajanlar: projeler.flatMap((proje) => proje.ajanlar),
      devirler,
      geometri: g,
      kamera: k,
      yukseklik: this.#boyut.h,
      boyut: (id) => (id === kimlikler.gobek ? this.#gobekBoyu : (this.#etiketler.get(id) ?? null)),
      isaretli: new Set([secili, imlec, this.#ustunde.ajan].filter((id) => id !== null)),
      onceki: this.#yerSiralari,
    });
    const degisiyor = yolda(this.#hareket, this.#hedef(), this.#hareket);
    this.#yerSiralari = degisiyor ? new Map() : secilenler;
    for (const [id, { oge }] of this.#etiketler) {
      etiketiKoy(oge, yerler.get(id) ?? null, hareketKapali);
    }
    for (const kunye of g.kunyeler) {
      const oge = this.#etiketler.get(kimlikler.kunye(kunye.anahtar))?.oge;
      oge?.classList.toggle("solda", kunye.taraf < 0);
    }
    const adlar = gizliler.filter((id) => id.startsWith("hp:") || id.startsWith("pb:")).length;
    if (adlar !== this.#gizliAd) {
      this.#gizliAd = adlar;
      this.#olaylar.onGizliAd(adlar);
    }
  }

  #dosyaAdiniKoy(): void {
    const oge = this.#ogeler.dosyaAdi;
    const dosya = this.#hedefler.dosyalar.find((aday) => aday.kimlik === this.#ustunde.dosya);
    oge.style.visibility = dosya ? "visible" : "hidden";
    if (dosya) {
      if (oge.textContent !== dosya.yol) {
        oge.textContent = dosya.yol;
      }
      const { w } = boyutu(oge);
      tasi(oge, Math.round(sinirla(dosya.x - w / 2, 6, this.#boyut.w - w - 6)), dosya.y - 32);
    }
  }

  /* The pointer: it tilts the scene, names what it is on, and opens it. */

  #dinle(): void {
    const { sahne, tuval } = this.#ogeler;
    sahne.addEventListener("pointermove", this.#fareGezdi);
    sahne.addEventListener("pointerleave", this.#fareCikti);
    tuval.addEventListener("click", this.#basildi);
  }

  #yerel(olay: MouseEvent): Nokta {
    const kose = this.#ogeler.sahne.getBoundingClientRect();
    return { x: olay.clientX - kose.left, y: olay.clientY - kose.top };
  }

  #fareGezdi = (olay: PointerEvent) => {
    const nokta = this.#yerel(olay);
    const { w, h } = this.#boyut;
    this.#bakis = this.#girdi.hareketKapali
      ? DURAN_BAKIS
      : {
          egim: -sinirla((nokta.y / h - 0.5) * 2, -1, 1) * EGILME.dikey,
          sapma: sinirla((nokta.x / w - 0.5) * 2, -1, 1) * EGILME.yatay,
        };
    this.#ustundeAyarla(
      olay.target === this.#ogeler.tuval
        ? this.#altindaki(nokta)
        : { ...HICBIRI, proje: kunyeProjesi(olay.target) },
    );
    this.#dongu.dokun();
  };

  #fareCikti = () => {
    this.#bakis = DURAN_BAKIS;
    this.#ustundeAyarla(HICBIRI);
    this.#dongu.dokun();
  };

  #basildi = (olay: MouseEvent) => {
    const { ajan, proje, dosya } = this.#altindaki(this.#yerel(olay));
    this.#dongu.dokun();
    if (ajan !== null) {
      this.#olaylar.onAjan(ajan);
    } else if (proje !== null) {
      this.#olaylar.onProje(proje);
    } else if (dosya === null) {
      this.#olaylar.onBosluk();
    }
  };

  #ustundeAyarla(yeni: Ustunde): void {
    const { ajan, proje } = this.#ustunde;
    this.#ustunde = yeni;
    this.#ogeler.sahne.classList.toggle("basilir", yeni.ajan !== null || yeni.proje !== null);
    if (ajan !== yeni.ajan || proje !== yeni.proje) {
      this.#olaylar.onUstunde(yeni.ajan, yeni.proje);
    }
  }

  #altindaki(nokta: Nokta): Ustunde {
    const uzaklik = (a: Nokta) => Math.hypot(nokta.x - a.x, nokta.y - a.y);
    const yakinlar = [...this.#hedefler.dugumler]
      .filter(([kimlik]) => (this.#son?.g.ajanlar.get(kimlik)?.alfa ?? 0) > 0.5)
      .filter(([, dugum]) => uzaklik(dugum) < Math.max(dugum.yaricap + 8, 13))
      .sort(([, a], [, b]) => uzaklik(a) - uzaklik(b));
    if (yakinlar[0]) {
      return { ...HICBIRI, ajan: yakinlar[0][0] };
    }
    const dosya = this.#hedefler.dosyalar.find((aday) => uzaklik(aday) < 9);
    if (dosya) {
      return { ...HICBIRI, dosya: dosya.kimlik };
    }
    return { ...HICBIRI, proje: this.#dilimAltinda(nokta) };
  }

  #dilimAltinda(nokta: Nokta): string | null {
    const son = this.#son;
    if (!son || this.#girdi.projeler.length < 2 || son.g.e > 0.05) {
      return null;
    }
    const { g, k } = son;
    // The wheel is seen at a slant; two points of its plane give the scale back.
    const merkez = k(g.merkez);
    const birim = 100;
    const yatay = k({ x: g.merkez.x + birim, y: g.merkez.y });
    const dikey = k({ x: g.merkez.x, y: g.merkez.y + birim });
    const dx = ((nokta.x - merkez.x) * birim) / (yatay.x - merkez.x);
    const dy = ((nokta.y - merkez.y) * birim) / (dikey.y - merkez.y);
    const oran = Math.hypot(dx, dy) / g.carkR;
    if (oran < 0.2 || oran > 1.14) {
      return null;
    }
    const aci = Math.atan2(-dy, dx);
    const dilim = g.dilimler.find((aday) => Math.abs(aciFarki(aci, aday.orta)) <= aday.genis / 2);
    return dilim?.anahtar ?? null;
  }
}

function kunyeProjesi(hedef: EventTarget | null): string | null {
  const etiket = hedef instanceof Element ? hedef.closest<HTMLElement>("[data-etiket]") : null;
  const id = etiket?.dataset.etiket ?? "";
  return id.startsWith("pb:") ? id.slice(3) : null;
}

function etiketiKoy(oge: HTMLElement, yer: EtiketYeri | null, tamPiksel: boolean): void {
  const gorunur = yer !== null && yer.alfa > 0.02;
  // A button there is no room for keeps its place in the tab order and for screen readers.
  if (oge.tagName === "BUTTON") {
    oge.style.visibility = "visible";
    oge.style.pointerEvents = gorunur ? "auto" : "none";
  } else {
    oge.style.visibility = gorunur ? "visible" : "hidden";
  }
  oge.style.opacity = gorunur ? yer.alfa.toFixed(3) : "0";
  if (gorunur) {
    const [x, y] = tamPiksel ? [Math.round(yer.x), Math.round(yer.y)] : [yer.x, yer.y];
    tasi(oge, x, y, yer.olcek);
  }
}

import { ara, sinirla, TAU } from "../../oda/harita/geometri";
import { KareDongusu } from "../../oda/harita/hareket";
import type { BeyinVerisi } from "./beyin/beyin";
import { kesir } from "./canlilik";
import { Cizici, ciziciKur } from "./cizici";
import {
  type Aday,
  type EtiketIstegi,
  etiketleriKoy,
  type KonanEtiket,
  type Kutu,
  kenarNoktasi,
} from "./etiket";
import { BAKIS, EGIM_SINIRI, type Gorunum, type Izdusum, Kamera, sigdir } from "./kamera";
import { type VaultRenkleri, vaultRenkleri, yazili } from "./renkler";
import {
  boyuIzle,
  boyut,
  daire,
  denetimde,
  dinle,
  dogru,
  ipucunuKoy,
  koy,
  type Nokta,
  ogeYap,
  SAKIN_ARALIK_MS,
  TIK_KAYMASI,
  TIK_YARICAPI,
  temayiIzle,
  yondekiNot,
} from "./sayfa";
import { Taneler, VURGU, yumusat } from "./taneler";
import type { HaritaVerisi } from "./veri";

/** The page's parts the scene moves; React says what they are. */
export interface SahneOgeleri {
  sahne: HTMLElement;
  /** The grains, and the lines and rings over them. */
  tuval: HTMLCanvasElement;
  ustTuval: HTMLCanvasElement;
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
  /** What a folder's balloon is called. */
  klasorAdi: (kume: number, yol: string | null, derinlik: number) => string;
}

export interface SahneOlaylari {
  onSec: (not: number | null) => void;
  /** Opens the note. */
  onAc: (not: number) => void;
  onKume: (kume: number | null) => void;
  /** How many groups have a name there is no room for. */
  onSigmayan: (sayi: number) => void;
}

/** A living part of the vault's map; it draws frame by frame, without React. */
export interface HaritaSahnesi {
  /** Whether this computer can draw it at all. */
  readonly cizebilir: boolean;
  guncelle(girdi: SahneGirdisi, olaylar: SahneOlaylari): void;
  yakinlas(kat: number): void;
  sifirla(): void;
  /** The note an arrow leads to from the chosen one. */
  komsu(yonX: number, yonY: number): number | null;
  kapat(): void;
}

const YEDEK_SAHNE = { w: 860, h: 640 };
const EN_COK_DPR = 1.5;
/** Names on the ring while nothing is chosen; nearer, there is room for more. */
const AD_SAYISI = { bas: 16, enCok: 40 };
/** With more notes than this only the named ones have a ring of their own. */
const HALKALI_NOT = 150;
/** The room a dot needs from the names of others; those of the first notes only, for speed. */
const NOKTA_KUTUSU = { boy: 6, enCok: 80 };
const KOMSU_ADI = 6;
const ESLESEN_ADI = 8;
const SALINIM_SN = 36;
/** The brain comes in this long. */
const BEYIN_SN = 0.9;
const ISIN_SN = 0.24;
const YAKINLIK_SINIRI = [1, 4] as const;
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
  /** What was pressed, if it is a button of its own: a group's name, or a note's. */
  kume: number | null;
  not: number | null;
}

/** The name of a note on the page: a button that opens it. */
interface NotAdi {
  oge: HTMLElement;
  w: number;
  h: number;
}

interface AdEtiketi {
  not: number;
  yer: Izdusum;
  kutu: KonanEtiket;
}

/** Where the brain ends on the page, as a share of half its length. */
const BEYIN_ALTI = 0.92;

/** The ring: the notes by their age, and the brain they are kept in. */
export class VaultSahnesi implements HaritaSahnesi {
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
  /** Where the camera's own slow sway is. */
  #evre = 0;
  /** What the user added to the camera, and where that is going. */
  #bakis = { donus: 0, egim: 0, yakinlik: 1 };
  #hedefBakis = { donus: 0, egim: 0, yakinlik: 1 };
  #kayma = { x: 0, y: 0 };

  #beyin: BeyinVerisi | null = null;
  #beyinAlfa = 0;
  #kapali = false;
  #isin = 1;
  #tanelerDegisti = true;

  #kamera: Kamera | null = null;
  #ustunde: number | null = null;
  /** The pointer is on the note's name, which needs no other label. */
  #adinda = false;
  #surukleme: Surukleme | null = null;
  #kumeOgeleri: { oge: HTMLElement; w: number; h: number }[] = [];
  readonly #adlar = new Map<number, NotAdi>();
  /** All notes, the newest first and then the best linked. */
  #sira: number[] = [];
  /** The names of the bands, and the brain. */
  #ortadakiler: Kutu[] = [];
  #ipucuOgesi: HTMLElement;
  #kumeYuvalari: ReadonlyMap<string, number> = new Map();
  #adYuvalari: ReadonlyMap<string, number> = new Map();
  #sigmayan = 0;

  constructor(ogeler: SahneOgeleri, girdi: SahneGirdisi, olaylar: SahneOlaylari) {
    this.#ogeler = ogeler;
    this.#girdi = girdi;
    this.#olaylar = olaylar;
    this.#renkler = vaultRenkleri(ogeler.sahne);
    this.#taneler = new Taneler(girdi.veri, this.#renkler);
    this.#gl = ciziciKur(ogeler.tuval);
    this.#ust = ogeler.ustTuval.getContext("2d");
    this.#ciziciyiKur();
    this.#ipucuOgesi = ogeYap("vh-ipucu", ogeler.etiketler);
    this.#sirala();
    this.#dongu = new KareDongusu({
      ciz: (gecenSn) => this.#kare(gecenSn),
      hareketKapali: () => this.#girdi.hareketKapali,
      gecisVar: () => this.#yolda(),
      canli: () => this.#girdi.veri.yollar.length > 0,
      sakinAralikMs: SAKIN_ARALIK_MS,
    });
    this.#kumeleriOku();
    this.#vurgula();
    this.#boyutla();
    this.#izle();
    this.#dinle();
    void this.#beyniGetir();
  }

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
    if (eski.secili !== girdi.secili) {
      this.#isin = girdi.hareketKapali ? 1 : 0;
      this.#ustunde = null;
      this.#adYuvalari = new Map();
    }
    this.#kumeleriOku();
    this.#vurgula();
    this.#dongu.dokun();
  }

  yakinlas(kat: number, nokta?: Nokta): void {
    const { w, h } = this.#boyut;
    const yeni = sinirla(this.#hedefBakis.yakinlik * kat, ...YAKINLIK_SINIRI);
    // What is under the pointer stays under it; without one, the brain stays where it is.
    const sabit =
      nokta ?? (this.#kamera ?? this.#kameraKur()).gor(0, this.#taneler.yerlesim.beyin.y, 0);
    const oran = yeni / this.#bakis.yakinlik;
    const [x, y] = [sabit.x - w / 2, sabit.y - h / 2];
    this.#kayma = { x: x - (x - this.#kayma.x) * oran, y: y - (y - this.#kayma.y) * oran };
    this.#bakis.yakinlik = yeni;
    this.#hedefBakis.yakinlik = yeni;
    this.#dongu.dokun();
  }

  sifirla(): void {
    this.#hedefBakis = { donus: 0, egim: 0, yakinlik: 1 };
    this.#kayma = { x: 0, y: 0 };
    this.#dongu.dokun();
  }

  komsu(yonX: number, yonY: number): number | null {
    const { veri, secili } = this.#girdi;
    const kamera = this.#kamera ?? this.#kameraKur();
    if (secili === null) {
      return veri.yollar.length > 0 ? 0 : null;
    }
    const yeri = (not: number) => this.#taneler.ekranda(not, kamera);
    return yondekiNot(secili, yonX, yonY, veri.baglar[secili] ?? [], veri.yollar.length, yeri);
  }

  kapat(): void {
    this.#kapali = true;
    this.#dongu.kapat();
    this.#cizici?.kapat();
    for (const birak of this.#birak) {
      birak();
    }
    this.#ipucuOgesi.remove();
    this.#adlariBirak(new Set());
    this.#ust?.setTransform(1, 0, 0, 1, 0, 0);
    this.#ust?.clearRect(0, 0, this.#ogeler.ustTuval.width, this.#ogeler.ustTuval.height);
  }

  /* What the scene is made of. */

  /** The brain's shape is large, so it is only read where the ring is looked at. */
  async #beyniGetir(): Promise<void> {
    if (!this.#cizici) {
      return;
    }
    try {
      const [{ beyniKur }, { BEYIN_VERISI }] = await Promise.all([
        import("./beyin/beyin"),
        import("./beyin/beyinVerisi"),
      ]);
      if (!this.#kapali) {
        this.#beyin = beyniKur(BEYIN_VERISI);
        this.#cizici?.beyniKoy(this.#beyin);
        this.#dongu.iste();
      }
    } catch (hata) {
      console.error("phoenix: the brain in the vault's map cannot be drawn", hata);
    }
  }

  #ciziciyiKur(): void {
    this.#cizici?.kapat();
    this.#cizici = null;
    if (this.#gl && !this.#gl.isContextLost()) {
      try {
        this.#cizici = new Cizici(this.#gl, this.#taneler, this.#renkler);
        if (this.#beyin) {
          this.#cizici.beyniKoy(this.#beyin);
        }
      } catch (hata) {
        // A driver that takes the canvas but not the shaders: the list still has it all.
        console.error("phoenix: the vault map cannot be drawn", hata);
      }
    }
    this.#tanelerDegisti = true;
  }

  #sirala(): void {
    const { yollar, gun, baglar } = this.#girdi.veri;
    this.#sira = yollar
      .map((_, not) => not)
      .sort(
        (a, b) =>
          (gun[a] ?? 0) - (gun[b] ?? 0) ||
          (baglar[b]?.length ?? 0) - (baglar[a]?.length ?? 0) ||
          a - b,
      );
  }

  #yenidenKur(): void {
    this.#sirala();
    this.#adlariBirak(new Set());
    this.#taneler = new Taneler(this.#girdi.veri, this.#renkler);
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

  #izle(): void {
    this.#birak.push(
      boyuIzle(this.#ogeler.sahne, () => {
        this.#boyutla();
        // Resizing clears the canvas; waiting for the next frame would flash.
        this.#ciz();
      }),
      temayiIzle(() => {
        this.#renkler = vaultRenkleri(this.#ogeler.sahne);
        this.#yenidenKur();
        this.#dongu.iste();
      }),
    );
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
      this.#isin < 1 ||
      (this.#beyin !== null && this.#beyinAlfa < 1) ||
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
    this.#bakis = { ...this.#hedefBakis };
    this.#isin = 1;
    this.#beyinAlfa = this.#beyin ? 1 : 0;
  }

  #ilerle(gecenSn: number): void {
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
    if (this.#beyin) {
      this.#beyinAlfa = Math.min(1, this.#beyinAlfa + gecenSn / BEYIN_SN);
    }
  }

  #kameraKur(): Kamera {
    const { w, h } = this.#boyut;
    const salinim = this.#girdi.hareketKapali ? 0 : 1;
    const egim = sinirla(
      BAKIS.egim + salinim * 0.04 * Math.sin(2 * this.#evre + 0.6) + this.#bakis.egim,
      ...EGIM_SINIRI,
    );
    const donus = salinim * 0.16 * Math.sin(this.#evre) + this.#bakis.donus;
    const { yakinlik } = this.#bakis;
    const [enCokX, enCokY] = [((yakinlik - 1) * w) / 2, ((yakinlik - 1) * h) / 2];
    this.#kayma = {
      x: sinirla(this.#kayma.x, -enCokX, enCokX),
      y: sinirla(this.#kayma.y, -enCokY, enCokY),
    };
    const durum = sigdir(this.#taneler.yerlesim, donus, egim, w, h);
    return new Kamera(durum, w, h, yakinlik, this.#kayma);
  }

  #ciz(): void {
    const { w, h } = this.#boyut;
    const { secili, eslesenler, hareketKapali, veri } = this.#girdi;
    const kamera = this.#kameraKur();
    this.#kamera = kamera;
    const dalgin = secili !== null || eslesenler !== null;
    const kivilcim = !hareketKapali;
    if (kivilcim) {
      this.#taneler.kivilcimlariYaz(this.#zaman, kamera.uzaklik);
    }
    this.#cizici?.ciz({
      kamera,
      zaman: this.#zaman,
      piksel: this.#dpr * sinirla(Math.min(w, h) / 850, 0.6, 1.5) * Math.sqrt(this.#bakis.yakinlik),
      olcek: this.#dpr * kamera.gor(0, this.#taneler.yerlesim.beyin.y, 0).olcek,
      zeminGucu: dalgin ? 0.35 : 1,
      beyinAlfa: yumusat(this.#beyinAlfa),
      kivilcim,
      tanelerDegisti: this.#tanelerDegisti,
    });
    this.#tanelerDegisti = false;
    const yazilar = veri.yollar.length > 0;
    const konanlar = this.#kumeAdlariniKoy(kamera, yazilar);
    const adlar = this.#notAdlariniKoy(kamera, yazilar, [...konanlar.values()]);
    this.#ustuCiz(kamera, yazilar, konanlar, adlar);
  }

  get #alan() {
    return { sol: 6, ust: 6, sag: this.#boyut.w - 6, alt: this.#boyut.h - 6 };
  }

  #bantlariKoy(kamera: Kamera, gorunur: boolean): Kutu[] {
    const yer = this.#taneler.yerlesim;
    const kutular: Kutu[] = [];
    for (const oge of this.#ogeler.etiketler.querySelectorAll<HTMLElement>("[data-bant]")) {
      const bant = yer.bantlar[Number(oge.dataset.bant)];
      oge.classList.toggle("yok", !gorunur || !bant);
      if (gorunur && bant) {
        const { x, y } = kamera.gor(...bant);
        const { w, h } = boyut(oge);
        koy(oge, x - w / 2, y - h / 2);
        kutular.push({ x, y, w, h });
      }
    }
    const merkez = this.#ogeler.etiketler.querySelector<HTMLElement>("[data-merkez]");
    merkez?.classList.toggle("yok", !gorunur);
    if (merkez && gorunur) {
      const { y, yaricap } = yer.beyin;
      const orta = kamera.gor(0, y, 0);
      koy(merkez, orta.x - boyut(merkez).w / 2, orta.y + BEYIN_ALTI * yaricap * orta.olcek);
    }
    return kutular;
  }

  #kumeAdaylari(sira: number, kamera: Kamera): Aday[] {
    const yeri = this.#taneler.yerlesim.isaretler[sira];
    if (!yeri) {
      return [];
    }
    const { x, y } = kamera.gor(...yeri);
    const orta = kamera.gor(0, 0, 0);
    const [dx, dy] = [x - orta.x, y - orta.y];
    const uzak = Math.hypot(dx, dy) || 1;
    return [
      { x, y, yonX: dx / uzak, yonY: dy / uzak },
      { x, y, yonX: 0, yonY: dy < 0 ? -1 : 1 },
      { x, y, yonX: dx < 0 ? -1 : 1, yonY: 0 },
    ];
  }

  /** A name over the brain would hide what goes on in it. */
  #beyinKutusu(kamera: Kamera): Kutu {
    const { y, yaricap } = this.#taneler.yerlesim.beyin;
    const orta = kamera.gor(0, y, 0);
    const boy = 1.7 * yaricap * orta.olcek;
    return { x: orta.x, y: orta.y, w: boy, h: boy * 0.8 };
  }

  #kumeAdlariniKoy(kamera: Kamera, gorunur: boolean): Map<string, KonanEtiket> {
    const { veri, odak, secili } = this.#girdi;
    this.#ortadakiler = [...this.#bantlariKoy(kamera, gorunur), this.#beyinKutusu(kamera)];
    const engeller = [...this.#engeller, ...this.#ortadakiler];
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
    const { veri, secili, eslesenler, odak } = this.#girdi;
    const enBagli = (notlar: readonly number[]) =>
      [...notlar].sort(
        (a, b) => (veri.baglar[b]?.length ?? 0) - (veri.baglar[a]?.length ?? 0) || a - b,
      );
    if (secili !== null) {
      const bas = this.#taneler.ekranda(secili, kamera);
      const komsular = enBagli(veri.baglar[secili] ?? []).slice(0, KOMSU_ADI);
      return [
        { not: secili },
        ...komsular.map((not) => {
          const yer = this.#taneler.ekranda(not, kamera);
          const [dx, dy] = [yer.x - bas.x, yer.y - bas.y];
          const uzak = Math.hypot(dx, dy);
          return uzak > 30 ? { not, yon: [dx / uzak, dy / uzak] as const } : { not };
        }),
      ];
    }
    if (eslesenler) {
      return eslesenler.slice(0, ESLESEN_ADI).map((not) => ({ not }));
    }
    const { bas, enCok } = AD_SAYISI;
    const sayi = Math.min(enCok, Math.round(bas * this.#bakis.yakinlik ** 1.5));
    const { sol, sag, ust, alt } = this.#alan;
    return this.#sira
      .filter((not) => {
        const { x, y } = this.#taneler.ekranda(not, kamera);
        return (
          x > sol && x < sag && y > ust && y < alt && (odak === null || veri.kume[not] === odak)
        );
      })
      .slice(0, sayi)
      .map((not) => ({ not }));
  }

  /** The button with a note's name and its folder; it is measured once. */
  #adi(not: number): NotAdi {
    const bilinen = this.#adlar.get(not);
    if (bilinen) {
      return bilinen;
    }
    const { veri, klasorAdi } = this.#girdi;
    const kume = veri.kume[not] ?? 0;
    const oge = document.createElement("button");
    oge.type = "button";
    // The list beside the map has the same for the keyboard and for screen readers.
    oge.tabIndex = -1;
    oge.setAttribute("aria-hidden", "true");
    oge.className = "vh-ad yok";
    oge.dataset.not = String(not);
    oge.style.setProperty("--ton", yazili(this.#taneler.ton(not), 1));
    const [ad, klasor] = [document.createElement("b"), document.createElement("i")];
    ad.textContent = veri.adlar[not] ?? "";
    klasor.textContent = klasorAdi(kume, veri.kumeler[kume]?.klasor ?? null, 0);
    oge.append(ad, klasor);
    this.#ogeler.etiketler.append(oge);
    const yeni = { oge, ...boyut(oge) };
    this.#adlar.set(not, yeni);
    return yeni;
  }

  #adlariBirak(kalanlar: ReadonlySet<number>): void {
    for (const [not, { oge }] of this.#adlar) {
      if (!kalanlar.has(not)) {
        oge.remove();
        this.#adlar.delete(not);
      }
    }
  }

  #notAdlariniKoy(kamera: Kamera, gorunur: boolean, dolu: readonly Kutu[]): AdEtiketi[] {
    const { secili } = this.#girdi;
    const adlilar = gorunur ? this.#adlilar(kamera) : [];
    this.#adlariBirak(new Set(adlilar.map(({ not }) => not)));
    const yerler = adlilar.map(({ not }) => this.#taneler.ekranda(not, kamera));
    const istekler = adlilar.map(({ not, yon }, sira): EtiketIstegi => {
      const { w, h } = this.#adi(not);
      const { x = 0, y = 0 } = yerler[sira] ?? {};
      const yonler = yon ? [yon, ...YONLER] : YONLER;
      return {
        kimlik: String(not),
        w,
        h,
        oncelik: adlilar.length - sira,
        adaylar: yonler.map(([yonX, yonY]) => ({ x, y, yonX, yonY })),
      };
    });
    const noktalar = this.#sira.slice(0, NOKTA_KUTUSU.enCok).map((not): Kutu => {
      const { x, y } = this.#taneler.ekranda(not, kamera);
      return { x, y, w: NOKTA_KUTUSU.boy, h: NOKTA_KUTUSU.boy };
    });
    const engeller = [...this.#engeller, ...this.#ortadakiler, ...dolu, ...noktalar];
    const konanlar = etiketleriKoy(istekler, this.#alan, engeller, this.#adYuvalari);
    this.#adYuvalari = new Map([...konanlar].map(([kimlik, { yuva }]) => [kimlik, yuva]));
    const adlar: AdEtiketi[] = [];
    adlilar.forEach(({ not }, sira) => {
      const { oge } = this.#adi(not);
      const kutu = konanlar.get(String(not));
      const yer = yerler[sira];
      oge.classList.toggle("yok", !kutu);
      oge.classList.toggle("sec", not === secili);
      oge.classList.toggle("ust", not === this.#ustunde);
      if (kutu && yer) {
        koy(oge, kutu.x - kutu.w / 2, kutu.y - kutu.h / 2);
        adlar.push({ not, yer, kutu });
      }
    });
    this.#ipucunuKoy(kamera, gorunur);
    return adlar;
  }

  #ipucunuKoy(kamera: Kamera, gorunur: boolean): void {
    const gizli = !gorunur || this.#adinda || this.#ustunde === this.#girdi.secili;
    const not = gizli ? null : this.#ustunde;
    ipucunuKoy(
      this.#ipucuOgesi,
      not === null ? null : this.#girdi.ipucu(not),
      not === null ? { x: 0, y: 0 } : this.#taneler.ekranda(not, kamera),
      this.#boyut.w,
    );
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
      const cipa = { x: kutu.cipaX, y: kutu.cipaY };
      dogru(ctx, cipa, kenari(kutu, cipa));
      daire(ctx, cipa, 1.5);
      ctx.fill();
    }
    for (const { not, yer, kutu } of adlar) {
      ctx.strokeStyle = yazili(this.#taneler.ton(not), 0.7);
      dogru(ctx, yer, kenari(kutu, yer));
    }
    this.#halkalariCiz(ctx, kamera, adlar);
    const { secili } = this.#girdi;
    const bakilan = secili ?? this.#ustunde;
    if (bakilan !== null) {
      this.#baglariCiz(ctx, kamera, bakilan, bakilan === secili);
    }
    if (secili !== null && this.#ustunde !== null && this.#ustunde !== secili) {
      const yer = this.#taneler.ekranda(this.#ustunde, kamera);
      ctx.strokeStyle = yazili(this.#renkler.isin, 0.95);
      ctx.lineWidth = 1.3;
      daire(ctx, yer, 6);
      ctx.stroke();
    }
  }

  /** Around each note, so that it is seen to be one that can be pressed and not dust. */
  #halkalariCiz(ctx: CanvasRenderingContext2D, kamera: Kamera, adlar: readonly AdEtiketi[]): void {
    const hepsi = this.#sira.length <= HALKALI_NOT;
    ctx.lineWidth = 1.2;
    for (const not of hepsi ? this.#sira : adlar.map((ad) => ad.not)) {
      const guc = this.#taneler.gucu(not) < 0.5 ? 0.2 : 0.75;
      ctx.strokeStyle = yazili(this.#taneler.ton(not), guc);
      daire(ctx, this.#taneler.ekranda(not, kamera), Math.max(6, this.#taneler.boy(not) * 0.9 + 3));
      ctx.stroke();
    }
  }

  #baglariCiz(ctx: CanvasRenderingContext2D, kamera: Kamera, not: number, guclu: boolean): void {
    const { isil, isin, vurgu } = this.#renkler;
    const { veri, hareketKapali } = this.#girdi;
    const bas = this.#taneler.ekranda(not, kamera);
    const uzanma = guclu ? yumusat(this.#isin) : 1;
    const kat = guclu ? 1 : 0.45;
    const isikli = (son: Nokta, ilkRenk: string, sonRenk: string) => {
      const gecis = ctx.createLinearGradient(bas.x, bas.y, son.x, son.y);
      gecis.addColorStop(0, ilkRenk);
      gecis.addColorStop(1, sonRenk);
      return gecis;
    };
    const uca = (son: Nokta): Nokta => ({
      x: ara(bas.x, son.x, uzanma),
      y: ara(bas.y, son.y, uzanma),
    });
    ctx.globalCompositeOperation = isil ? "lighter" : "source-over";
    ctx.lineCap = "round";
    const merkez = kamera.gor(0, this.#taneler.yerlesim.beyin.y, 0);
    ctx.strokeStyle = isikli(merkez, yazili(isin, 0.9 * kat), yazili(vurgu, 0.2 * kat));
    ctx.lineWidth = guclu ? 1.6 : 1;
    dogru(ctx, bas, uca(merkez));
    (veri.baglar[not] ?? []).forEach((oteki, sira) => {
      const son = this.#taneler.ekranda(oteki, kamera);
      const ton = this.#taneler.ton(oteki);
      if (isil && guclu) {
        ctx.strokeStyle = yazili(isin, 0.14);
        ctx.lineWidth = 4;
        dogru(ctx, bas, uca(son));
      }
      ctx.strokeStyle = isikli(son, yazili(isin, kat), yazili(ton, (isil ? 0.6 : 0.8) * kat));
      ctx.lineWidth = guclu ? 1.5 : 1;
      dogru(ctx, bas, uca(son));
      if (guclu && uzanma >= 1) {
        ctx.strokeStyle = yazili(ton, 1);
        ctx.lineWidth = 1.2;
        daire(ctx, son, 5);
        ctx.stroke();
        if (!hareketKapali) {
          const yol = kesir(this.#zaman * 0.42 + sira * 0.37);
          ctx.fillStyle = yazili(isin, (1 - yol) * 0.95);
          daire(ctx, { x: ara(bas.x, son.x, yol), y: ara(bas.y, son.y, yol) }, 2);
          ctx.fill();
        }
      }
    });
    ctx.globalCompositeOperation = "source-over";
    const boy = Math.max(4, this.#taneler.boy(not) * 0.9);
    ctx.strokeStyle = yazili(isin, 1);
    ctx.lineWidth = guclu ? 1.6 : 1.3;
    daire(ctx, bas, boy + 3);
    ctx.stroke();
    if (guclu) {
      ctx.strokeStyle = yazili(isin, 0.45);
      ctx.lineWidth = 1;
      const nefes = hareketKapali ? 0 : 2 * Math.sin(this.#zaman * 2.4);
      daire(ctx, bas, boy + 9 + nefes);
      ctx.stroke();
    }
  }

  /* The pointer: it turns the scene, names what it is on, and chooses it. */

  #dinle(): void {
    const { sahne, tuval } = this.#ogeler;
    this.#birak.push(
      dinle(sahne, "pointerdown", this.#basildi),
      dinle(sahne, "pointermove", this.#gezdi),
      dinle(sahne, "pointerup", this.#birakildi),
      dinle(sahne, "pointercancel", () => this.#suruklemeyiBirak()),
      dinle(sahne, "pointerleave", () => {
        this.#ustundeAyarla(null);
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
        if (denetimde(olay)) {
          return;
        }
        const not = this.#enYakin(this.#yerel(olay));
        if (not === null) {
          this.sifirla();
        } else {
          this.#olaylar.onAc(not);
        }
      }),
    );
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

  #yerel(olay: MouseEvent): Nokta {
    const kose = this.#ogeler.sahne.getBoundingClientRect();
    return { x: olay.clientX - kose.left, y: olay.clientY - kose.top };
  }

  #basildi = (olay: PointerEvent) => {
    if (olay.button !== 0 || denetimde(olay)) {
      return;
    }
    const kume = ustundeki(olay, "kume");
    const not = ustundeki(olay, "not");
    const { donus, egim } = this.#hedefBakis;
    this.#surukleme = {
      ...this.#yerel(olay),
      donus,
      egim,
      yol: 0,
      kume,
      not,
    };
    // A name is a button of its own; taking the pointer would take its click.
    if (kume === null && not === null) {
      this.#ogeler.sahne.setPointerCapture?.(olay.pointerId);
    }
    this.#dongu.dokun();
  };

  #gezdi = (olay: PointerEvent) => {
    const nokta = this.#yerel(olay);
    const surukleme = this.#surukleme;
    if (surukleme) {
      const [dx, dy] = [nokta.x - surukleme.x, nokta.y - surukleme.y];
      surukleme.yol = Math.max(surukleme.yol, Math.abs(dx) + Math.abs(dy));
      if (surukleme.yol > TIK_KAYMASI) {
        const { aralik, egim } = BAKIS;
        const [enAz, enCok] = EGIM_SINIRI;
        this.#hedefBakis.donus = sinirla(surukleme.donus - dx * 0.006, -aralik, aralik);
        this.#hedefBakis.egim = sinirla(surukleme.egim + dy * 0.005, enAz - egim, enCok - egim);
        this.#bakis = { ...this.#hedefBakis, yakinlik: this.#bakis.yakinlik };
        this.#ogeler.sahne.classList.add("tutuyor");
      }
    } else {
      const ad = ustundeki(olay, "not");
      this.#adinda = ad !== null;
      this.#ustundeAyarla(denetimde(olay) ? null : (ad ?? this.#enYakin(nokta)));
    }
    this.#dongu.dokun();
  };

  #birakildi = (olay: PointerEvent) => {
    const surukleme = this.#surukleme;
    this.#suruklemeyiBirak();
    if (!surukleme || surukleme.yol > TIK_KAYMASI || surukleme.kume !== null) {
      return;
    }
    if (surukleme.not === null) {
      this.#olaylar.onSec(this.#enYakin(this.#yerel(olay)));
    } else {
      this.#olaylar.onAc(surukleme.not);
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

  #enYakin(nokta: Nokta): number | null {
    const kamera = this.#kamera;
    if (!kamera) {
      return null;
    }
    let en: number | null = null;
    let enUzak = TIK_YARICAPI ** 2;
    for (let not = 0; not < this.#girdi.veri.yollar.length; not++) {
      const yer = this.#taneler.ekranda(not, kamera);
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

/** Which group's or note's name the pointer is on. */
function ustundeki(olay: MouseEvent, tur: "kume" | "not"): number | null {
  const oge = olay.target instanceof Element ? olay.target.closest(`[data-${tur}]`) : null;
  return oge instanceof HTMLElement ? Number(oge.dataset[tur]) : null;
}

/** Where a line to a name ends: at its edge. */
function kenari(kutu: Kutu, { x, y }: Nokta): Nokta {
  const [kx, ky] = kenarNoktasi(kutu, x, y);
  return { x: kx, y: ky };
}

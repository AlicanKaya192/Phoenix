import type { EkranOlaylari, TerminalEkrani } from "./ekran";
import type { TerminalBoyutu, TerminalKabugu } from "./kabuk";

export interface TerminalSekmesi {
  no: number;
  /** The shell, and later what the program in it calls itself. */
  ad: string;
  /** The name of its folder; empty for the user's own. */
  klasor: string;
  /** Marked in it, with the spaces a terminal fills its lines with taken off. */
  secim: string;
  ekran: TerminalEkrani;
}

export interface TerminalDurumu {
  sekmeler: readonly TerminalSekmesi[];
  secili: number | null;
  aciliyor: boolean;
  acilamadi: boolean;
}

type EkranAc = (ad: string, olaylar: EkranOlaylari) => TerminalEkrani;

/** Until the first drawing says how large the place is. */
const ILK_BOYUT: TerminalBoyutu = { columns: 100, rows: 12 };

/** Loaded with the first terminal: most chats never open one. */
const xtermIleAc = async (): Promise<EkranAc> => (await import("./ekran")).ekranAc;

/** What is marked, as the lines a reader sees. */
export function secilenMetin(secim: string): string {
  return secim
    .split(/\r?\n/)
    .map((satir) => satir.trimEnd())
    .join("\n")
    .replace(/^\n+|\n+$/g, "");
}

function sonParca(klasor: string | null): string {
  return klasor?.split(/[\\/]/).filter(Boolean).at(-1) ?? "";
}

/** Shells name the window after their own file, which says nothing to the user. */
const DOSYA_ADI = /\.exe\s*$/i;

/**
 * The open terminals of the window. They live here and not in what draws them, so that a
 * program goes on while the panel is hidden or another page is open.
 */
export class Terminaller {
  readonly #kabuk: TerminalKabugu;
  readonly #ekranYukle: () => Promise<EkranAc>;
  readonly #baglantiAc: (adres: string) => void;
  readonly #dinleyenler = new Set<() => void>();
  readonly #kimlikler = new Map<number, number>();
  #son = 0;
  #durum: TerminalDurumu = { sekmeler: [], secili: null, aciliyor: false, acilamadi: false };

  constructor(
    kabuk: TerminalKabugu,
    baglantiAc: (adres: string) => void,
    ekranYukle: () => Promise<EkranAc> = xtermIleAc,
  ) {
    this.#kabuk = kabuk;
    this.#baglantiAc = baglantiAc;
    this.#ekranYukle = ekranYukle;
  }

  dinle = (dinleyen: () => void): (() => void) => {
    this.#dinleyenler.add(dinleyen);
    return () => this.#dinleyenler.delete(dinleyen);
  };

  durum = (): TerminalDurumu => this.#durum;

  async ac(klasor: string | null, etiket: string): Promise<void> {
    if (this.#durum.aciliyor) {
      return;
    }
    this.#yaz({ aciliyor: true, acilamadi: false });
    this.#son += 1;
    const no = this.#son;
    let ekran: TerminalEkrani | undefined;
    try {
      const ekranAc = await this.#ekranYukle();
      let boyut = ILK_BOYUT;
      const yeni = ekranAc(etiket, {
        yazildi: (metin) => this.#kabukla(no, (id) => this.#kabuk.yaz(id, metin)),
        boyutlandi: (olculen) => {
          boyut = olculen;
          this.#kabukla(no, (id) => this.#kabuk.boyutla(id, olculen));
        },
        secildi: (secim) => this.#sekmeyiYaz(no, { secim: secilenMetin(secim) }),
        adlandi: (ad) => {
          if (ad.trim() !== "" && !DOSYA_ADI.test(ad)) {
            this.#sekmeyiYaz(no, { ad: ad.trim() });
          }
        },
        baglantiAc: this.#baglantiAc,
      });
      ekran = yeni;
      const { id, shell } = await this.#kabuk.ac(klasor, boyut, (haber) => {
        if (haber === "ended") {
          this.#kaldir(no);
          return;
        }
        yeni.goster(new Uint8Array(haber), () =>
          this.#kabukla(no, (acik) => this.#kabuk.cizildi(acik, haber.byteLength)),
        );
      });
      this.#kimlikler.set(no, id);
      this.#yaz({
        sekmeler: [
          ...this.#durum.sekmeler,
          { no, ad: shell, klasor: sonParca(klasor), secim: "", ekran },
        ],
        secili: no,
        aciliyor: false,
      });
    } catch (hata) {
      console.error("phoenix: the terminal could not be opened", hata);
      ekran?.kapat();
      this.#yaz({ aciliyor: false, acilamadi: true });
    }
  }

  sec(no: number): void {
    this.#yaz({ secili: no });
  }

  /** The programs that run in the given ones beside their shells. */
  async calisanlar(nolar: readonly number[]): Promise<string[]> {
    const hepsi = await Promise.all(
      nolar.map(async (no) => {
        const id = this.#kimlikler.get(no);
        try {
          return id === undefined ? [] : await this.#kabuk.calisanlar(id);
        } catch (hata) {
          // Better asked once too often than a program ended without a word.
          console.error("phoenix: the terminal does not say what runs in it", hata);
          return [this.#durum.sekmeler.find((sekme) => sekme.no === no)?.ad ?? ""];
        }
      }),
    );
    return [...new Set(hepsi.flat())];
  }

  kapat(no: number): void {
    this.#kabukla(no, (id) => this.#kabuk.kapat(id));
    this.#kaldir(no);
  }

  #kaldir(no: number): void {
    this.#kimlikler.delete(no);
    const { sekmeler, secili } = this.#durum;
    const sira = sekmeler.findIndex((sekme) => sekme.no === no);
    const giden = sekmeler[sira];
    if (!giden) {
      return;
    }
    const kalan = sekmeler.filter((sekme) => sekme !== giden);
    this.#yaz({
      sekmeler: kalan,
      secili: secili === no ? ((kalan[sira] ?? kalan.at(-1))?.no ?? null) : secili,
    });
    giden.ekran.kapat();
  }

  #kabukla(no: number, is: (id: number) => Promise<void>): void {
    const id = this.#kimlikler.get(no);
    if (id !== undefined) {
      is(id).catch((hata: unknown) => {
        console.error("phoenix: the terminal does not answer", hata);
      });
    }
  }

  #sekmeyiYaz(no: number, degisen: Partial<TerminalSekmesi>): void {
    this.#yaz({
      sekmeler: this.#durum.sekmeler.map((sekme) =>
        sekme.no === no ? { ...sekme, ...degisen } : sekme,
      ),
    });
  }

  #yaz(degisen: Partial<TerminalDurumu>): void {
    this.#durum = { ...this.#durum, ...degisen };
    for (const dinleyen of this.#dinleyenler) {
      dinleyen();
    }
  }
}

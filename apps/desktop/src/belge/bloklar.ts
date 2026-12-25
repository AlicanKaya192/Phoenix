import type { DocumentChoices } from "../protokol/uretilen/DocumentChoices";
import type { BelgeYeri } from "./duzenle";

/** A part of a document the user picked to say something about. */
export interface BelgeSecimi {
  /** The block it is in. */
  blok: string;
  /** What was picked: all the block says, or the words marked in it. */
  metin: string;
  /** Its place in the source, where the user may change that by hand. */
  yer?: BelgeYeri;
}

/** What the marks below are drawn from. */
export interface BlokGorunumu {
  secilebilir: boolean;
  secili: string | null;
  /** The one the Tab key stops at; the first one until the user was somewhere. */
  durak: string | null;
  yeniler: ReadonlySet<string>;
  /** The columns with choices, where the user may change the source; `null` where not. */
  secenekler: readonly DocumentChoices[] | null;
}

/** The part of the syntax tree this file touches. */
interface Dugum {
  type: string;
  tagName?: string;
  value?: string;
  properties?: Record<string, unknown>;
  children?: Dugum[];
  position?: { start: { offset?: number }; end: { offset?: number } };
}

const BLOKLAR: ReadonlySet<string> = new Set([
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "p",
  "pre",
  "li",
  "tr",
]);
const LISTELER: ReadonlySet<string> = new Set(["ul", "ol"]);

const cocuklari = (dugum: Dugum) => dugum.children ?? [];

/** What stands in the cells of a row; an empty one says nothing. */
function hucreler(satir: Dugum): string[] {
  return cocuklari(satir)
    .filter(({ type }) => type === "element")
    .map(yazisi)
    .filter((yazi) => yazi !== "");
}

/** What a node reads as; HTML in it is the text it is drawn as. */
function yazisi(dugum: Dugum): string {
  const { type, tagName = "", value = "" } = dugum;
  if (type !== "element") {
    return value;
  }
  if (tagName === "br") {
    return "\n";
  }
  if (tagName === "tr") {
    return hucreler(dugum).join(" | ");
  }
  const ic = cocuklari(dugum).map((alt) =>
    LISTELER.has(alt.tagName ?? "")
      ? cocuklari(alt)
          .filter((oge) => oge.tagName === "li")
          .map((oge) => `\n- ${yazisi(oge)}`)
          .join("")
      : yazisi(alt),
  );
  const yazi = ic.join("").trim();
  return tagName === "pre" ? yazi : yazi.replaceAll(/[ \t]*\n\s*/g, "\n");
}

/** What a block is known by. A row moved by another one is still the same: its number is left out. */
function adi(dugum: Dugum): string {
  return dugum.tagName === "tr"
    ? hucreler(dugum)
        .filter((yazi) => !/^\d+$/.test(yazi))
        .join(" | ")
    : yazisi(dugum);
}

/** Where a node stands in the source, as attributes; none for one the source does not have. */
function yeri({ position }: Dugum): Record<string, number> {
  const bas = position?.start.offset;
  const son = position?.end.offset;
  return bas === undefined || son === undefined ? {} : { dataBas: bas, dataSon: son };
}

const sutunAdi = (ad: string) => ad.trim().toLocaleLowerCase();

/** Marks the cells of a table that stand under a column with choices. */
function secmelileriIsaretle(tablo: Dugum, secenekler: readonly DocumentChoices[]): void {
  const satirlar = (ad: string) =>
    cocuklari(tablo)
      .filter(({ tagName }) => tagName === ad)
      .flatMap(cocuklari)
      .filter(({ tagName }) => tagName === "tr")
      .map((satir) => cocuklari(satir).filter(({ type }) => type === "element"));
  const sutunlar = (satirlar("thead")[0] ?? []).map((baslik) =>
    secenekler.findIndex(({ column }) => sutunAdi(column) === sutunAdi(yazisi(baslik))),
  );
  for (const satir of satirlar("tbody")) {
    satir.forEach((hucre, sira) => {
      const sutun = sutunlar[sira] ?? -1;
      if (sutun !== -1 && hucre.position) {
        hucre.properties = {
          ...hucre.properties,
          ...yeri(hucre),
          dataSutun: sutun,
          dataDeger: yazisi(hucre),
        };
      }
    });
  }
}

/** Marks the blocks of a document, so that they can be picked and told apart in its next version. */
export function blokla({ secilebilir, secili, durak, yeniler, secenekler }: BlokGorunumu) {
  return (kok: Dugum) => {
    const bulunan: { dugum: Dugum; ad: string }[] = [];
    const kacinci = new Map<string, number>();
    const gez = (dugum: Dugum, maddede: boolean) => {
      const { tagName = "" } = dugum;
      // The names of the columns are about every row, and an item's paragraph is the item.
      if (tagName === "thead") {
        return;
      }
      if (tagName === "table" && secenekler) {
        secmelileriIsaretle(dugum, secenekler);
      }
      if (BLOKLAR.has(tagName) && !(maddede && tagName === "p")) {
        const yazi = adi(dugum);
        const sira = kacinci.get(yazi) ?? 0;
        kacinci.set(yazi, sira + 1);
        bulunan.push({ dugum, ad: sira === 0 ? yazi : `${yazi}#${sira}` });
      }
      for (const alt of cocuklari(dugum)) {
        gez(alt, tagName === "li");
      }
    };
    gez(kok, false);
    const ilk = bulunan.find(({ ad }) => ad === durak) ?? bulunan[0];
    for (const blok of bulunan) {
      const { dugum, ad } = blok;
      dugum.properties = {
        ...dugum.properties,
        dataBlok: ad,
        ...(yeniler.has(ad) && { className: ["belge-yeni"] }),
        ...(secilebilir && { dataYazi: yazisi(dugum), tabIndex: blok === ilk ? 0 : -1 }),
        ...(secenekler && { ...yeri(dugum), dataTur: dugum.tagName }),
        ...(ad === secili && { ariaCurrent: "true" }),
      };
    }
  };
}

/** What a press on the page picks: the block under it, or the words marked within that block. */
export function secimiOku(hedef: Element, isaretli: Selection | null): BelgeSecimi | null {
  const blok = hedef.closest<HTMLElement>("[data-blok][data-yazi]");
  const kelimeler = isaretli?.toString().trim() ?? "";
  if (!blok) {
    return null;
  }
  const { blok: ad = "", yazi = "" } = blok.dataset;
  if (!isaretli || isaretli.isCollapsed || kelimeler === "") {
    return { blok: ad, metin: yazi, ...kaynaktaki(blok, yazi, 0) };
  }
  if (!blok.contains(isaretli.anchorNode) || !blok.contains(isaretli.focusNode)) {
    return null;
  }
  const once = document.createRange();
  once.selectNodeContents(blok);
  const { startContainer, startOffset } = isaretli.getRangeAt(0);
  once.setEnd(startContainer, startOffset);
  const kacinci = once.toString().split(kelimeler).length - 1;
  return { blok: ad, metin: kelimeler, ...kaynaktaki(blok, kelimeler, kacinci) };
}

function kaynaktaki(
  { dataset: { bas, son, tur = "" } }: HTMLElement,
  metin: string,
  kacinci: number,
): Pick<BelgeSecimi, "yer"> {
  return bas === undefined || son === undefined
    ? {}
    : { yer: { bas: Number(bas), son: Number(son), tur, metin, kacinci } };
}

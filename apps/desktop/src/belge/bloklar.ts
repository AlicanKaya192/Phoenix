/** A part of a document the user picked to say something about. */
export interface BelgeSecimi {
  /** The block it is in. */
  blok: string;
  /** What was picked: all the block says, or the words marked in it. */
  metin: string;
}

/** What the marks below are drawn from. */
export interface BlokGorunumu {
  secilebilir: boolean;
  secili: string | null;
  /** The one the Tab key stops at; the first one until the user was somewhere. */
  durak: string | null;
  yeniler: ReadonlySet<string>;
}

/** The part of the syntax tree this file touches. */
interface Dugum {
  type: string;
  tagName?: string;
  value?: string;
  properties?: Record<string, unknown>;
  children?: Dugum[];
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

/** Marks the blocks of a document, so that they can be picked and told apart in its next version. */
export function blokla({ secilebilir, secili, durak, yeniler }: BlokGorunumu) {
  return (kok: Dugum) => {
    const bulunan: { dugum: Dugum; ad: string }[] = [];
    const kacinci = new Map<string, number>();
    const gez = (dugum: Dugum, maddede: boolean) => {
      const { tagName = "" } = dugum;
      // The names of the columns are about every row, and an item's paragraph is the item.
      if (tagName === "thead") {
        return;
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
    return { blok: ad, metin: yazi };
  }
  const icinde = blok.contains(isaretli.anchorNode) && blok.contains(isaretli.focusNode);
  return icinde ? { blok: ad, metin: kelimeler } : null;
}

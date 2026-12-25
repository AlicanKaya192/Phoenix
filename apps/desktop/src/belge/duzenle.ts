/** Where something stands in the Markdown of a document, and what the user picked of it. */
export interface BelgeYeri {
  /** The block's place in the source, from its first sign to past its last. */
  bas: number;
  son: number;
  /** What the block is drawn as: `p`, `h2`, `li`, `tr` and so on. */
  tur: string;
  /** The picked words as they are read, or all the block says. */
  metin: string;
  /** How many times the same words stand in the block before the picked ones. */
  kacinci: number;
}

export type Bicim = "kalin" | "italik" | "baslik" | "liste";

const ISARET = { kalin: "**", italik: "*" } as const;

const arasina = (kaynak: string, bas: number, son: number, yeni: string) =>
  kaynak.slice(0, bas) + yeni + kaynak.slice(son);

/** The source with another word in a cell of a table. */
export function hucreyiYaz(
  kaynak: string,
  { bas, son }: Pick<BelgeYeri, "bas" | "son">,
  yeni: string,
): string {
  const hucre = kaynak.slice(bas, son);
  const once = hucre.startsWith("|") ? "|" : "";
  const sonra = hucre.length > 1 && /(?<!\\)\|$/.test(hucre) ? "|" : "";
  return arasina(kaynak, bas, son, `${once} ${yeni.replaceAll("|", "\\|")} ${sonra}`);
}

/** Code and addresses are no words of the text: they are blanked, and all else keeps its place. */
const OKUNMAYAN = /(`+)(?:(?!\1)[\s\S])+\1|\]\([^()\s]*\)|https?:\/\/\S+/g;

/** The picked words in the source; `null` where signs stand among them, as half a bold name. */
function kelimeleriBul(
  kaynak: string,
  { bas, son, tur, metin, kacinci }: BelgeYeri,
): { bas: number; son: number } | null {
  // A sign put around several cells or items would stand in the first and the last of them.
  if (metin === "" || metin.includes("\n") || (tur === "tr" && metin.includes("|"))) {
    return null;
  }
  const yazi = kaynak.slice(bas, son).replace(OKUNMAYAN, (parca) => "\0".repeat(parca.length));
  let yer = yazi.indexOf(metin);
  for (let kalan = kacinci; kalan > 0 && yer !== -1; kalan -= 1) {
    yer = yazi.indexOf(metin, yer + metin.length);
  }
  return yer === -1 ? null : { bas: bas + yer, son: bas + yer + metin.length };
}

/** How many asterisks stand right before and right after a place. */
function yildizlar(kaynak: string, bas: number, son: number): number {
  const once = /\**$/.exec(kaynak.slice(0, bas))?.[0].length ?? 0;
  const sonra = /^\**/.exec(kaynak.slice(son))?.[0].length ?? 0;
  return Math.min(once, sonra);
}

function kelimeleriBicimle(
  kaynak: string,
  yer: BelgeYeri,
  bicim: "kalin" | "italik",
): string | null {
  const bulunan = kelimeleriBul(kaynak, yer);
  if (!bulunan) {
    return null;
  }
  const { bas, son } = bulunan;
  const isaret = ISARET[bicim];
  const yildiz = yildizlar(kaynak, bas, son);
  // One is slanted, two are bold and three are both.
  const zaten = bicim === "kalin" ? yildiz >= 2 : yildiz % 2 === 1;
  const kelimeler = kaynak.slice(bas, son);
  return zaten
    ? arasina(kaynak, bas - isaret.length, son + isaret.length, kelimeler)
    : arasina(kaynak, bas, son, isaret + kelimeler + isaret);
}

const tekSatir = (metin: string) => metin.trim().replaceAll(/\s*\n\s*/g, " ");

function blogunBicimi(blok: string, tur: string, bicim: "baslik" | "liste"): string | null {
  if (tur === "p") {
    return (bicim === "baslik" ? "## " : "- ") + tekSatir(blok);
  }
  if (bicim === "baslik" && /^h[1-6]$/.test(tur) && blok.startsWith("#")) {
    return blok.replace(/^#+\s*/, "").replace(/\s+#+\s*$/, "");
  }
  // An item with others below it is not one paragraph.
  if (bicim === "liste" && tur === "li" && !blok.trim().includes("\n")) {
    return blok.trim().replace(/^(?:[-*+]|\d+[.)])\s+(?:\[[ xX]\]\s+)?/, "");
  }
  return null;
}

/** The source with the words or the block in another form, or back in the plain one. */
export function bicimle(kaynak: string, yer: BelgeYeri, bicim: Bicim): string | null {
  if (bicim === "kalin" || bicim === "italik") {
    return kelimeleriBicimle(kaynak, yer, bicim);
  }
  const yeni = blogunBicimi(kaynak.slice(yer.bas, yer.son), yer.tur, bicim);
  if (yeni === null || yer.tur !== "li") {
    return yeni === null ? null : arasina(kaynak, yer.bas, yer.son, yeni);
  }
  // Without empty lines around it the text would still belong to its neighbours.
  const once = kaynak.slice(0, yer.bas).replace(/\n*$/, "");
  const sonra = kaynak.slice(yer.son).replace(/^\n*/, "");
  return [once, yeni, sonra].filter((parca) => parca !== "").join("\n\n");
}

/** Whether the words can lead somewhere; what is typed is only read as an address of the web. */
function adresi(yazilan: string): string | null {
  const adres = yazilan.trim();
  if (!/^https?:\/\/[^\s<>]+$/i.test(adres) || !URL.canParse(adres)) {
    return null;
  }
  return adres.replaceAll("(", "%28").replaceAll(")", "%29");
}

/** The source with the picked words as a link; `null` where that is no address or no plain words. */
export function baglantiYap(kaynak: string, yer: BelgeYeri, yazilan: string): string | null {
  const adres = adresi(yazilan);
  const bulunan = kelimeleriBul(kaynak, yer);
  return adres && bulunan
    ? arasina(
        kaynak,
        bulunan.bas,
        bulunan.son,
        `[${kaynak.slice(bulunan.bas, bulunan.son)}](${adres})`,
      )
    : null;
}

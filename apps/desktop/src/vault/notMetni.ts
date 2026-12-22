/** The scheme a `[[link]]` gets on its way through the Markdown; nothing outside follows it. */
const BAG_ONEKI = "phoenix-not:";

const BAG = /!?\[\[([^[\]\n]+)\]\]/g;

/** The part of the syntax tree this file touches. */
interface Dugum {
  type: string;
  value?: string;
  url?: string;
  children?: Dugum[];
}

/** The note without the fields at its start, which are shown as tags and the author. */
export function govde(metin: string): string {
  const eslesme = /^---\n(?:[\s\S]*?\n)?---[ \t]*(?:\n|$)/.exec(metin);
  return eslesme ? metin.slice(eslesme[0].length) : metin;
}

/** The heading a note starts with, apart from what follows; empty when it starts otherwise. */
export function baslikVeKalan(metin: string): { baslik: string; kalan: string } {
  const eslesme = /^(?:[ \t]*\n)*(# [^\n]+)(?:\n|$)/.exec(metin);
  return { baslik: eslesme?.[1] ?? "", kalan: metin.slice(eslesme?.[0].length ?? 0) };
}

/** The note's name in `[[name#heading|shown]]`, and what is shown for it. */
function bagiOku(ic: string): { hedef: string; yazi: string } {
  const [yer = "", ...yazilar] = ic.split("|");
  const yazi = yazilar.join("|").trim();
  const hedef = (yer.split("#")[0] ?? "").trim();
  return { hedef, yazi: yazi || yer.trim() };
}

function metniAyir(metin: string): Dugum[] {
  const parcalar: Dugum[] = [];
  let son = 0;
  for (const eslesme of metin.matchAll(BAG)) {
    const { hedef, yazi } = bagiOku(eslesme[1] ?? "");
    if (eslesme.index > son) {
      parcalar.push({ type: "text", value: metin.slice(son, eslesme.index) });
    }
    parcalar.push({
      type: "link",
      url: BAG_ONEKI + encodeURIComponent(hedef),
      children: [{ type: "text", value: yazi }],
    });
    son = eslesme.index + eslesme[0].length;
  }
  if (son < metin.length) {
    parcalar.push({ type: "text", value: metin.slice(son) });
  }
  return parcalar;
}

/** Turns `[[links]]` in text into links; code is no text, so it is left alone. */
export function vaultBaglari() {
  const gez = (dugum: Dugum) => {
    dugum.children = dugum.children?.flatMap((alt) => {
      if (alt.type === "text" && alt.value !== undefined) {
        return metniAyir(alt.value);
      }
      // A link inside a link would be two targets for one press.
      if (alt.type !== "link") {
        gez(alt);
      }
      return [alt];
    });
  };
  return gez;
}

/** The name a link made by `vaultBaglari` holds; `null` for every other address. */
export function bagHedefi(adres: string | undefined): string | null {
  if (!adres?.startsWith(BAG_ONEKI)) {
    return null;
  }
  try {
    return decodeURIComponent(adres.slice(BAG_ONEKI.length));
  } catch {
    // Written by hand into the note, and not a name at all.
    return null;
  }
}

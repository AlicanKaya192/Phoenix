/** With one message; more would leave no room for what the user writes. */
export const EN_COK_ALINTI = 5;

export interface AyrilmisMesaj {
  alintilar: string[];
  soz: string;
}

/** The quotes with one more, unless it is there already or there is no room for it. */
export function alintiEkle(alintilar: readonly string[], yeni: string): readonly string[] {
  return alintilar.includes(yeni) || alintilar.length >= EN_COK_ALINTI
    ? alintilar
    : [...alintilar, yeni];
}

/*
 * Agents' programs take `@name` anywhere in a message for a file to read. What is quoted
 * is only data, so each one gets the backslash Markdown reads as nothing.
 */
const atlariKacir = (yazi: string) => yazi.replace(/\\*@/g, "\\$&");
const atlariGeriAl = (yazi: string) => yazi.replace(/\\(\\*@)/g, "$1");

function alintiBlogu(alinti: string): string {
  return atlariKacir(alinti)
    .split("\n")
    .map((satir) => (satir === "" ? ">" : `> ${satir}`))
    .join("\n");
}

function blokYazisi(blok: string): string {
  return atlariGeriAl(blok.replace(/^> ?/gm, ""));
}

/** What goes to the agent: every quote in Markdown, then what the user wrote. */
export function alintiliMesaj(alintilar: readonly string[], soz: string): string {
  return [...alintilar.map(alintiBlogu), soz].join("\n\n");
}

/** A quote at the start, the empty line after it, and something still to come. */
const ILK_ALINTI = /^((?:>(?: [^\n]*)?\n)+)\n(?=[\s\S]*\S)/;

/**
 * The parts of a message `alintiliMesaj` made; any other is the user's words alone.
 *
 * A quote the user typed by hand in the same form cannot be told apart and is drawn alike.
 */
export function alintiliMesajiAyir(mesaj: string): AyrilmisMesaj {
  const alintilar: string[] = [];
  let soz = mesaj;
  for (let ilk = ILK_ALINTI.exec(soz); ilk; ilk = ILK_ALINTI.exec(soz)) {
    const [hepsi, blok = ""] = ilk;
    alintilar.push(blokYazisi(blok.slice(0, -1)));
    soz = soz.slice(hepsi.length);
  }
  return { alintilar, soz };
}

/** The core calls a chat by the start of its first message, quotes and all. */
export function alintisizBaslik(baslik: string): string {
  const { alintilar, soz } = alintiliMesajiAyir(baslik);
  if (alintilar.length > 0) {
    return soz;
  }
  return baslik.startsWith("> ") ? blokYazisi(baslik).replace(/\s+/g, " ") : baslik;
}

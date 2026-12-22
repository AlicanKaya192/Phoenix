// Turkish suffixes follow the last vowel as a word is read, and agent names
// are English words: "Claude" is read "klod", so it takes "'a", not "'e".
const OKUNUS: Record<string, string> = {
  Claude: "klod",
  "Claude Code": "klod kod",
  Codex: "kodeks",
  "Codex CLI": "kodeks siel ay",
};

const UNLULER = "aeıioöuü";
const KALIN = "aıou";

function okunus(ad: string): string {
  return (OKUNUS[ad] ?? ad).toLocaleLowerCase("tr");
}

function sonUnlu(kelime: string): string {
  const harfler = [...kelime].reverse();
  return harfler.find((harf) => UNLULER.includes(harf)) ?? "e";
}

function unluyleBiter(kelime: string): boolean {
  return UNLULER.includes(kelime.at(-1) ?? "");
}

/** Dative ending of a name: Claude'a, Codex'e, Gemini'ye. */
export function yonelmeEki(ad: string): string {
  const kelime = okunus(ad);
  const unlu = KALIN.includes(sonUnlu(kelime)) ? "a" : "e";
  return unluyleBiter(kelime) ? `'y${unlu}` : `'${unlu}`;
}

const SERT_UNSUZLER = "çfhkpsşt";

/** Ablative ending of a name: Claude'dan, Codex'ten. */
export function ayrilmaEki(ad: string): string {
  const kelime = okunus(ad);
  const unlu = KALIN.includes(sonUnlu(kelime)) ? "a" : "e";
  return `'${SERT_UNSUZLER.includes(kelime.at(-1) ?? "") ? "t" : "d"}${unlu}n`;
}

/** Genitive ending of a name: Claude Code'un, Codex'in, Kimi'nin. */
export function ilgiEki(ad: string): string {
  const kelime = okunus(ad);
  const unlu = DORTLU[sonUnlu(kelime)] ?? "i";
  return unluyleBiter(kelime) ? `'n${unlu}n` : `'${unlu}n`;
}

const DORTLU: Record<string, string> = {
  a: "ı",
  ı: "ı",
  e: "i",
  i: "i",
  o: "u",
  u: "u",
  ö: "ü",
  ü: "ü",
};

// Endings by how the last non-zero part of the number is read:
// bir-i, iki-si, üç-ü … and on-u, yirmi-si, otuz-u …
const BIRLER = ["", "'i", "'si", "'ü", "'ü", "'i", "'sı", "'si", "'i", "'u"];
const ONLAR = ["", "'u", "'si", "'u", "'ı", "'si", "'ı", "'i", "'i", "'ı"];

/** "1'i", "2'si", "3'ü": how many of a group, as in "1'i gizli". */
export function belirtmeEki(sayi: number): string {
  if (sayi % 10 !== 0) {
    return BIRLER[sayi % 10] ?? "";
  }
  if (sayi % 100 !== 0) {
    return ONLAR[Math.floor(sayi / 10) % 10] ?? "";
  }
  return sayi % 1000 !== 0 ? "'ü" : "'i";
}

const BIRLER_BULUNMA = ["", "'de", "'de", "'te", "'te", "'te", "'da", "'de", "'de", "'da"];
const ONLAR_BULUNMA = ["'da", "'da", "'de", "'da", "'ta", "'de", "'ta", "'te", "'de", "'da"];

/** Locative ending of a number below a hundred, as in "19:40'ta" and "09:00'da". */
export function bulunmaEki(sayi: number): string {
  return (
    (sayi % 10 === 0 ? ONLAR_BULUNMA[Math.floor(sayi / 10) % 10] : BIRLER_BULUNMA[sayi % 10]) ?? ""
  );
}

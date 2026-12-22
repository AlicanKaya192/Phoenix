/** Letters that keep their mark when they are taken apart. */
const SADE: Record<string, string> = { ı: "i", ß: "ss", ø: "o", ł: "l", đ: "d", æ: "ae", œ: "oe" };

/** A text as it is compared, and where each of its letters came from. */
interface Katlanmis {
  metin: string;
  kaynak: number[];
}

function harfiKatla(harf: string): string {
  return [...harf.normalize("NFKD").toLowerCase()]
    .filter((parca) => !/\p{M}/u.test(parca))
    .map((parca) => SADE[parca] ?? parca)
    .join("");
}

/** Without capitals, dots and tails: "İ", "I", "ı" and "i" are one letter here. */
function katla(metin: string): Katlanmis {
  const sonuc: Katlanmis = { metin: "", kaynak: [] };
  let yer = 0;
  for (const harf of metin) {
    const katlanan = harfiKatla(harf);
    sonuc.metin += katlanan;
    sonuc.kaynak.push(...Array.from(katlanan, () => yer));
    yer += harf.length;
  }
  return sonuc;
}

type Aralik = readonly [bas: number, son: number];

export interface Suzulen<T> {
  oge: T;
  /** The parts of the name that were asked for. */
  araliklar: readonly Aralik[];
}

/** Better first: every word begins a word of the name, is in the name, or only in its menu. */
enum Uyum {
  SozcukBasi,
  AdIcinde,
  Yer,
}

function sozcukBasi(metin: string, sozcuk: string): number {
  let yer = metin.indexOf(sozcuk);
  while (yer > 0 && /[\p{L}\p{N}]/u.test(metin[yer - 1] ?? "")) {
    yer = metin.indexOf(sozcuk, yer + 1);
  }
  return yer;
}

function esle(ad: Katlanmis, yer: string, sozcukler: readonly string[], uzunluk: number) {
  let uyum = Uyum.SozcukBasi;
  const araliklar: Aralik[] = [];
  for (const sozcuk of sozcukler) {
    const basta = sozcukBasi(ad.metin, sozcuk);
    const bas = basta >= 0 ? basta : ad.metin.indexOf(sozcuk);
    if (bas < 0 && !yer.includes(sozcuk)) {
      return null;
    }
    uyum = Math.max(uyum, basta >= 0 ? Uyum.SozcukBasi : bas >= 0 ? Uyum.AdIcinde : Uyum.Yer);
    if (bas >= 0) {
      const sonHarf = ad.kaynak[bas + sozcuk.length - 1] ?? 0;
      // Up to where the next letter of the name begins.
      const son = ad.kaynak.find((kaynak) => kaynak > sonHarf) ?? uzunluk;
      araliklar.push([ad.kaynak[bas] ?? 0, son]);
    }
  }
  return { uyum, araliklar };
}

/** The entries whose name or menu has every word of the question; the closest come first. */
export function suz<T extends { ad: string; yer: string }>(
  ogeler: readonly T[],
  sorgu: string,
): Suzulen<T>[] {
  const sozcukler = katla(sorgu).metin.split(/\s+/).filter(Boolean);
  return ogeler
    .flatMap((oge) => {
      const eslesen = esle(katla(oge.ad), katla(oge.yer).metin, sozcukler, oge.ad.length);
      return eslesen ? [{ oge, ...eslesen }] : [];
    })
    .sort((a, b) => a.uyum - b.uyum);
}

/** Cuts a name into its marked and unmarked parts. */
export function parcala(
  ad: string,
  araliklar: readonly Aralik[],
): { metin: string; vurgulu: boolean; bas: number }[] {
  const parcalar: { metin: string; vurgulu: boolean; bas: number }[] = [];
  let yer = 0;
  const ekle = (son: number, vurgulu: boolean) => {
    if (son > yer) {
      const onceki = parcalar.at(-1);
      if (onceki?.vurgulu && vurgulu) {
        onceki.metin += ad.slice(yer, son);
      } else {
        parcalar.push({ metin: ad.slice(yer, son), vurgulu, bas: yer });
      }
      yer = son;
    }
  };
  for (const [bas, son] of [...araliklar].sort((a, b) => a[0] - b[0])) {
    ekle(bas, false);
    ekle(son, true);
  }
  ekle(ad.length, false);
  return parcalar;
}

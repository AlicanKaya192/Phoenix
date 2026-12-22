import type { ChangedFile } from "../../protokol/uretilen/ChangedFile";

/** A line of the tree; `dosya` is `null` for a folder. */
export interface AgacSatiri {
  yol: string;
  ad: string;
  derinlik: number;
  dosya: ChangedFile | null;
}

interface Klasor {
  altlar: Map<string, Klasor>;
  dosyalar: { ad: string; dosya: ChangedFile }[];
}

const bosKlasor = (): Klasor => ({ altlar: new Map(), dosyalar: [] });

/** The lines of the tree: folders before files, and the hidden files at the end. */
export function agacSatirlari(dosyalar: readonly ChangedFile[]): AgacSatiri[] {
  const kok = bosKlasor();
  for (const dosya of dosyalar.filter(({ hidden }) => !hidden)) {
    const klasorler = dosya.path.split("/");
    const ad = klasorler.pop() ?? dosya.path;
    let yer = kok;
    for (const klasor of klasorler) {
      const alt = yer.altlar.get(klasor) ?? bosKlasor();
      yer.altlar.set(klasor, alt);
      yer = alt;
    }
    yer.dosyalar.push({ ad, dosya });
  }
  const gizliler = dosyalar
    .filter(({ hidden }) => hidden)
    .map((dosya) => ({ yol: dosya.path, ad: dosya.path, derinlik: 0, dosya }));
  return [...klasorSatirlari(kok, "", 0), ...gizliler];
}

function klasorSatirlari(klasor: Klasor, ustYol: string, derinlik: number): AgacSatiri[] {
  const altlar = [...klasor.altlar].flatMap(([ad, alt]) => {
    const yol = `${ustYol}${ad}/`;
    const satir = { yol, ad: `${ad}/`, derinlik, dosya: null };
    return [satir, ...klasorSatirlari(alt, yol, derinlik + 1)];
  });
  const dosyalar = klasor.dosyalar.map(({ ad, dosya }) => ({
    yol: dosya.path,
    ad,
    derinlik,
    dosya,
  }));
  return [...altlar, ...dosyalar];
}

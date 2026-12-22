/** A line of the vault's tree. */
export interface AgacSatiri {
  yol: string;
  ad: string;
  derinlik: number;
  klasorMu: boolean;
}

interface Klasor {
  altlar: Map<string, Klasor>;
  notlar: string[];
}

const bosKlasor = (): Klasor => ({ altlar: new Map(), notlar: [] });

/** The folder a note or folder is in; empty for the vault's own. */
export function klasoru(yol: string): string {
  return yol.slice(0, Math.max(0, yol.lastIndexOf("/")));
}

/** The file's name with its extension. */
export function dosyaAdi(yol: string): string {
  return yol.slice(yol.lastIndexOf("/") + 1);
}

/** What a person calls the note. */
export function notAdi(yol: string): string {
  return dosyaAdi(yol).replace(/\.md$/i, "");
}

/** For comparing names: capitals and the four Turkish and English i's count as one. */
export function katla(metin: string): string {
  return metin.normalize("NFC").replace(/[Iİı]/g, "i").toLowerCase();
}

/** The lines of the tree, folders before notes; what is in a closed folder is left out. */
export function agacSatirlari(
  notlar: readonly string[],
  klasorler: readonly string[],
  kapali: ReadonlySet<string>,
  dil: string,
): AgacSatiri[] {
  const kok = bosKlasor();
  const klasorAc = (yol: string): Klasor => {
    let yer = kok;
    for (const ad of yol === "" ? [] : yol.split("/")) {
      const alt = yer.altlar.get(ad) ?? bosKlasor();
      yer.altlar.set(ad, alt);
      yer = alt;
    }
    return yer;
  };
  for (const klasor of klasorler) {
    klasorAc(klasor);
  }
  for (const not of notlar) {
    klasorAc(klasoru(not)).notlar.push(not);
  }

  const { compare } = new Intl.Collator(dil, { numeric: true });
  const satirlar: AgacSatiri[] = [];
  const yaz = (klasor: Klasor, onek: string, derinlik: number) => {
    for (const [ad, alt] of [...klasor.altlar].sort(([a], [b]) => compare(a, b))) {
      const yol = onek + ad;
      satirlar.push({ yol, ad, derinlik, klasorMu: true });
      if (!kapali.has(yol)) {
        yaz(alt, `${yol}/`, derinlik + 1);
      }
    }
    for (const yol of klasor.notlar.sort((a, b) => compare(notAdi(a), notAdi(b)))) {
      satirlar.push({ yol, ad: dosyaAdi(yol), derinlik, klasorMu: false });
    }
  };
  yaz(kok, "", 0);
  return satirlar;
}

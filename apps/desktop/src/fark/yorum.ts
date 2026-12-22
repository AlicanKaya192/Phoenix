import type { FarkSatirYeri } from "./farkSatiri";

/** What the user wrote on one line of a difference. */
export interface FarkYorumu extends FarkSatirYeri {
  dosya: string;
  metin: string;
  anMs: number;
}

export function ayniYer(yorum: FarkYorumu, dosya: string, yer: FarkSatirYeri): boolean {
  return yorum.dosya === dosya && yorum.taraf === yer.taraf && yorum.no === yer.no;
}

/** Adds the comment, or writes it over the one on the same line. */
export function yorumuYaz(yorumlar: readonly FarkYorumu[], yeni: FarkYorumu): FarkYorumu[] {
  return [...yorumlar.filter((eski) => !ayniYer(eski, yeni.dosya, yeni)), yeni];
}

export interface YorumMesajiMetinleri {
  baslik: string;
  satir: (dosya: string, no: number, silinmis: boolean) => string;
}

/**
 * The message the agent gets: the user's words and where they stand. No line
 * of the difference goes with it, and a file's name, which an agent may have
 * chosen, stays one quoted word.
 */
export function yorumMesaji(
  yorumlar: readonly FarkYorumu[],
  { baslik, satir }: YorumMesajiMetinleri,
): string {
  const sirali = [...yorumlar].sort((a, b) => a.dosya.localeCompare(b.dosya) || a.no - b.no);
  return [
    baslik,
    ...sirali.map(
      (yorum) =>
        `${satir(JSON.stringify(yorum.dosya), yorum.no, yorum.taraf === "eski")}\n${yorum.metin}`,
    ),
  ].join("\n\n");
}

import type { SohbetDurumu } from "../durum/sohbet";

/** How many steps of an agent's own list are done. */
export interface Oran {
  biten: number;
  toplam: number;
}

/** Rounded down, so that a hundred means that nothing is left. */
export function yuzdesi({ biten, toplam }: Oran): number {
  return Math.floor((biten / toplam) * 100);
}

/** An empty list says nothing of how far the work is. */
export function oranVarsa(biten: number, toplam: number): Oran | null {
  return toplam > 0 ? { biten, toplam } : null;
}

/** How far the turn that runs is; `null` where its agent keeps no list: nobody could tell then. */
export function surenOran({ ogeler, turSuruyor }: Pick<SohbetDurumu, "ogeler" | "turSuruyor">) {
  if (!turSuruyor) {
    return null;
  }
  for (let sira = ogeler.length - 1; sira >= 0; sira -= 1) {
    const oge = ogeler[sira];
    const listeler =
      oge?.tur === "ajan" ? oge.parcalar.filter((parca) => parca.tur === "ilerleme") : [];
    const liste = listeler.at(-1);
    if (liste) {
      return liste.suruyor ? oranVarsa(liste.biten, liste.toplam) : null;
    }
  }
  return null;
}

import type { SohbetDurumu } from "./sohbet";

/** What an agent beside some work answers with alone; `spoken.rs` tells it to. */
export const ISE_AIT = "[[work]]";
export const ONA_DEGIL = "[[nothing]]";
export const PROJE = "[[project]]";

const ISARETLER = [ISE_AIT, ONA_DEGIL, PROJE];

type Oge = SohbetDurumu["ogeler"][number];

const isaretMi = (oge: Oge | undefined): boolean =>
  oge?.tur === "ajan" &&
  oge.parcalar.some(
    (parca) =>
      parca.tur === "metin" && ISARETLER.some((isaret) => parca.metin.trim().startsWith(isaret)),
  );

/** Without what the agent handed over: that stands in the chat it was meant for. */
export function devredilensiz(ogeler: readonly Oge[]): Oge[] {
  return ogeler.filter(
    (oge, yer) => !isaretMi(oge) && !(oge.tur === "kullanici" && isaretMi(ogeler[yer + 1])),
  );
}

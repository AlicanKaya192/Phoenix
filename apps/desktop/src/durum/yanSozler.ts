import type { SohbetDurumu } from "./sohbet";

/** What an agent that is spoken with answers with alone; `spoken.rs` tells it to. */
export const ISE_AIT = "[[work]]";
export const ONA_DEGIL = "[[nothing]]";
export const PROJE = "[[project]]";
/** What the user wants needs the windows of other programs, and that is switched off. */
export const BILGISAYAR_GEREK = "[[computer]]";
/** The chat is to go on with another model, whose name follows. */
export const BASKA_MODEL = "[[model]]";

const ISARETLER = [ISE_AIT, ONA_DEGIL, PROJE, BILGISAYAR_GEREK, BASKA_MODEL];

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

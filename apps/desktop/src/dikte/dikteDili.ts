import { DILLER, type Dil } from "../dil/dil";

const ANAHTAR = "phoenix.dikteDili";

/** The language the user chose to dictate in; the interface's own until they do. */
export function kayitliDikteDili(
  arayuzDili: Dil,
  depo: Pick<Storage, "getItem"> = localStorage,
): Dil {
  try {
    const kayitli = depo.getItem(ANAHTAR);
    return DILLER.find((dil) => dil === kayitli) ?? arayuzDili;
  } catch {
    // Storage can be turned off.
    return arayuzDili;
  }
}

export function dikteDiliniKaydet(dil: Dil, depo: Pick<Storage, "setItem"> = localStorage): void {
  try {
    depo.setItem(ANAHTAR, dil);
  } catch {
    // Without storage the choice lasts until the window closes.
  }
}

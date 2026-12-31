import { kayitliAda } from "../ada/adaAyari";
import { kayitliListeler } from "../ajanSecimi/modelListeleri";
import { cabaAnahtari, kayitliSecim, type SonSecim } from "../ajanSecimi/sonSecim";
import type { AjaninModeli } from "../sorulanModel/AjanModelSecimi";
import { yerelAd } from "../sorulanModel/sorulanModel";

/** Whom a new chat of the island begins with, as the settings have it; `{}` is whom was picked last. */
export const adaninBaslangici = (): AjaninModeli => kayitliAda().baslangic;

/** What the island begins with: that of the settings, or else what the user picked last. */
export function adaninSecimi(): SonSecim {
  const son = kayitliSecim();
  const { runs_on, effort } = adaninBaslangici();
  if (!runs_on) {
    return son;
  }
  const { agent: ajan, model: id } = runs_on;
  const model = kayitliListeler()
    .get(ajan)
    ?.modeller.find((biri) => biri.id === id) ?? {
    id,
    name: yerelAd(id),
    description: "",
    is_default: false,
  };
  const cabalar = new Map(son.cabalar);
  if (effort) {
    cabalar.set(cabaAnahtari(ajan, model), effort);
  } else {
    cabalar.delete(cabaAnahtari(ajan, model));
  }
  return { ajan, modeller: new Map(son.modeller).set(ajan, model), cabalar };
}

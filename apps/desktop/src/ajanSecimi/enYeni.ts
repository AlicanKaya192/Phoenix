import type { AjanTuru } from "../ortak/ajanlar";
import type { AgentModel } from "../protokol/uretilen/AgentModel";
import type { ModelListesi } from "./modelListeleri";
import { cabaAnahtari, type SecilenModel, type SonSecim } from "./sonSecim";

/** Not what tells one line of models from another. */
const HATTI_AYIRMAYAN = new Set(["claude", "preview", "latest"]);

interface Surum {
  /** `opus`, `gpt luna`: what stays the same from one version to the next. */
  hat: string;
  sayilar: number[];
}

/** `null` where neither the id nor the name tells a version. */
function surumu({ id, name }: AgentModel): Surum | null {
  // `opus` is an id without a version; its name has it.
  const parcalar = (/\d/.test(id) ? id : name)
    .toLowerCase()
    .replace(/\[.*\]$/, "")
    .split(/[\s-]+/);
  const sayiMi = (parca: string) => /^\d+(\.\d+)*$/.test(parca);
  // Eight digits are the day it came out.
  const sayilar = parcalar
    .filter((parca) => sayiMi(parca) && parca.length !== 8)
    .flatMap((parca) => parca.split(".").map(Number));
  const hat = parcalar.filter((parca) => !sayiMi(parca) && !HATTI_AYIRMAYAN.has(parca)).join(" ");
  return sayilar.length > 0 ? { hat, sayilar } : null;
}

function yeniMi(a: readonly number[], b: readonly number[]): boolean {
  const fark = Array.from({ length: Math.max(a.length, b.length) }, (_, sira) => sira).find(
    (sira) => (a[sira] ?? 0) !== (b[sira] ?? 0),
  );
  return fark !== undefined && (a[fark] ?? 0) > (b[fark] ?? 0);
}

/** Whether `yeni` names a later version of what `eski` names. */
export function yeniSurumMu(eski: string, yeni: string): boolean {
  const adi = (name: string) => surumu({ id: name, name, description: "", is_default: false });
  const [once, simdi] = [adi(eski), adi(yeni)];
  return once !== null && once.hat === simdi?.hat && yeniMi(simdi.sayilar, once.sayilar);
}

/** The newest model of the same line; `null` when the list has none newer or as new. */
function enYenisi(model: AgentModel, modeller: readonly AgentModel[]): AgentModel | null {
  const kendi = surumu(model);
  if (!kendi) {
    return null;
  }
  let enYeni: AgentModel | null = null;
  let sayilar = kendi.sayilar;
  for (const aday of modeller) {
    const onun = surumu(aday);
    if (onun?.hat !== kendi.hat || yeniMi(sayilar, onun.sayilar)) {
      continue;
    }
    if (enYeni === null || yeniMi(onun.sayilar, sayilar)) {
      enYeni = aday;
      sayilar = onun.sayilar;
    }
  }
  return enYeni;
}

/** An older version than the newest is meant: the choice then stays with it. */
export function secildi(model: AgentModel, liste: ModelListesi | undefined): SecilenModel {
  const enYeni = liste?.durum === "hazir" ? enYenisi(model, liste.modeller) : null;
  const eski = enYeni !== null && enYeni.id !== model.id;
  return eski ? { ...model, sabit: true } : model;
}

const ayniMi = (a: AgentModel, b: AgentModel) =>
  a.id === b.id &&
  a.name === b.name &&
  a.description === b.description &&
  a.is_default === b.is_default &&
  a.efforts?.join() === b.efforts?.join();

/**
 * The choice with each model as its account has it now: whoever picked the
 * newest gets the next one as well, with the same effort. The same object
 * when nothing is new.
 */
export function enYeniyle(
  secim: SonSecim,
  listeler: ReadonlyMap<AjanTuru, ModelListesi>,
): SonSecim {
  const modeller = new Map(secim.modeller);
  const cabalar = new Map(secim.cabalar);
  let degisti = false;
  for (const [ajan, eski] of secim.modeller) {
    const liste = listeler.get(ajan);
    if (liste?.durum !== "hazir") {
      continue;
    }
    const ayni = liste.modeller.find(({ id }) => id === eski.id);
    const yeni = eski.sabit ? ayni : (enYenisi(eski, liste.modeller) ?? ayni);
    if (!yeni || ayniMi(yeni, eski)) {
      continue;
    }
    modeller.set(ajan, eski.sabit ? { ...yeni, sabit: true } : yeni);
    const caba = cabalar.get(cabaAnahtari(ajan, eski));
    if (caba && yeni.efforts?.includes(caba) && !cabalar.has(cabaAnahtari(ajan, yeni))) {
      cabalar.set(cabaAnahtari(ajan, yeni), caba);
    }
    degisti = true;
  }
  return degisti ? { ...secim, modeller, cabalar } : secim;
}

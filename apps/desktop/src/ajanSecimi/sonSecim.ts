import { AJAN_ADLARI, type AjanTuru } from "../ortak/ajanlar";
import type { AgentModel } from "../protokol/uretilen/AgentModel";
import { modelMi } from "./modelListeleri";

/** The island and the main window both read and write it. */
export const SECIM_KAYDI = "phoenix.sonSecim";

export interface SecilenModel extends AgentModel {
  /** It was picked although a newer one was there, so none takes its place. */
  sabit?: boolean;
}

/** What the user last picked for a chat; the next new one starts with it. */
export interface SonSecim {
  ajan: AjanTuru | null;
  /** An agent without an entry picks its own model. */
  modeller: ReadonlyMap<AjanTuru, SecilenModel>;
  /** By `cabaAnahtari`; one without an entry is left to the agent. */
  cabalar: ReadonlyMap<string, string>;
}

/** Each model keeps the effort it was last given. */
export function cabaAnahtari(ajan: AjanTuru, model: AgentModel | null): string {
  return `${ajan} ${model?.id ?? ""}`;
}

const ajanMi = (deger: unknown): deger is AjanTuru =>
  typeof deger === "string" && Object.hasOwn(AJAN_ADLARI, deger);

function girdiler(deger: unknown): [string, unknown][] {
  return typeof deger === "object" && deger !== null ? Object.entries(deger) : [];
}

export function kayitliSecim(depo: Pick<Storage, "getItem"> = localStorage): SonSecim {
  let kayit: Partial<Record<keyof SonSecim, unknown>> = {};
  try {
    kayit = JSON.parse(depo.getItem(SECIM_KAYDI) ?? "{}") ?? {};
  } catch {
    // Storage can be turned off or hold something else.
  }
  return {
    ajan: ajanMi(kayit.ajan) ? kayit.ajan : null,
    modeller: new Map(
      girdiler(kayit.modeller).filter(
        (girdi): girdi is [AjanTuru, SecilenModel] => ajanMi(girdi[0]) && modelMi(girdi[1]),
      ),
    ),
    cabalar: new Map(
      girdiler(kayit.cabalar).filter(
        (girdi): girdi is [string, string] => typeof girdi[1] === "string",
      ),
    ),
  };
}

export function secimiKaydet(
  { ajan, modeller, cabalar }: SonSecim,
  depo: Pick<Storage, "setItem"> = localStorage,
): void {
  try {
    depo.setItem(
      SECIM_KAYDI,
      JSON.stringify({
        ajan,
        modeller: Object.fromEntries(modeller),
        cabalar: Object.fromEntries(cabalar),
      }),
    );
  } catch {
    // Without storage the choice lasts until the window closes.
  }
}

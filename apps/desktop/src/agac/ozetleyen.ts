import { AJAN_ADLARI } from "../ortak/ajanlar";
import type { AskedModel } from "../protokol/uretilen/AskedModel";
import { ILK_SORULAN } from "../sorulanModel/sorulanModel";

const KAYIT_ANAHTARI = "phoenix.ozetleyen";

function sorulanMi(deger: unknown): deger is AskedModel {
  if (typeof deger !== "object" || deger === null) {
    return false;
  }
  const { agent, model } = deger as Partial<AskedModel>;
  return typeof agent === "string" && agent in AJAN_ADLARI && typeof model === "string";
}

/** Who wrote the summaries the last time. */
export function kayitliOzetleyen(): AskedModel {
  try {
    const kayit: unknown = JSON.parse(localStorage.getItem(KAYIT_ANAHTARI) ?? "null");
    return sorulanMi(kayit) ? kayit : ILK_SORULAN;
  } catch {
    // Storage can be turned off or hold something else.
    return ILK_SORULAN;
  }
}

export function ozetleyeniKaydet(model: AskedModel): void {
  try {
    localStorage.setItem(KAYIT_ANAHTARI, JSON.stringify(model));
  } catch {
    // Without storage the choice lasts until the panel closes.
  }
}

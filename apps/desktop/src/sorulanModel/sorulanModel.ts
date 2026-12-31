import { kayitliListeler } from "../ajanSecimi/modelListeleri";
import { AJAN_ADLARI } from "../ortak/ajanlar";
import type { AskedModel } from "../protokol/uretilen/AskedModel";

/** Whom the core asks until the user picks somebody else (`first_asked`). */
export const ILK_SORULAN: AskedModel = { agent: "claude", model: "sonnet" };

/** The name of a model on this computer without its server: `ollama/qwen3:4b` is `qwen3:4b`. */
export function yerelAd(kimlik: string): string {
  return kimlik.slice(kimlik.indexOf("/") + 1);
}

/** Its name as the agent's own list had it, or its id. */
export function secilenAdi({ agent, model }: AskedModel): string {
  if (agent === "local") {
    return yerelAd(model);
  }
  const liste = kayitliListeler().get(agent)?.modeller;
  return liste?.find(({ id }) => id === model)?.name ?? model;
}

/** The same with whose it is before it, and the name of its effort behind it. */
export function sorulanAdi(secilen: AskedModel, caba?: string): string {
  const ad = [secilenAdi(secilen), caba].filter(Boolean).join(" · ");
  return secilen.agent === "local" ? ad : `${AJAN_ADLARI[secilen.agent].ad} · ${ad}`;
}

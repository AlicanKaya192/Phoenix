import { AJAN_ADLARI, type AjanTuru } from "../ortak/ajanlar";
import type { SecimMetinleri } from "./metinler/tr";

/** An effort as the interface calls it; one it does not know keeps the CLI's own word. */
export function cabaAdi(m: SecimMetinleri, caba: string): string {
  const adlar: Record<string, string> = m.cabalar;
  return (Object.hasOwn(adlar, caba) ? adlar[caba] : undefined) ?? caba;
}

/** "Opus 5.5 · Yüksek"; the model alone while its effort is left to the agent. */
export function modelVeCaba(m: SecimMetinleri, model: string, caba: string | null): string {
  if (caba === null) {
    return model;
  }
  // Gemini's CLI names the two in one word.
  const ek = `-${caba}`;
  const ad = model.endsWith(ek) ? model.slice(0, -ek.length) : model;
  return `${ad} · ${cabaAdi(m, caba)}`;
}

/** What stands for the model when the agent picks it; an effort leaves it little room. */
export function ajaninModeli(m: SecimMetinleri, ajan: AjanTuru, caba: string | null): string {
  const { ad } = AJAN_ADLARI[ajan];
  return caba === null ? m.cipVarsayilan(ad) : ad;
}

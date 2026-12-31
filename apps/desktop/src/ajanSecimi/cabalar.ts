import { AJAN_ADLARI, type AjanTuru } from "../ortak/ajanlar";
import type { SecimMetinleri } from "./metinler/tr";

/**
 * What each agent's own program calls its efforts. The same word sent to two
 * CLIs has another name in each: `xhigh` is "Extra" in Claude Code and
 * "Extra High" in Codex, whose `low` is "Light". Read from Claude Code 2.1.332,
 * Codex 0.179.0 and Antigravity 1.6.3.
 */
const ADLARI: Record<AjanTuru, Readonly<Record<string, keyof SecimMetinleri["cabalar"]>>> = {
  claude: { low: "low", medium: "medium", high: "high", xhigh: "extra", max: "max" },
  codex: {
    none: "none",
    minimal: "minimal",
    low: "light",
    medium: "medium",
    high: "high",
    xhigh: "extraHigh",
    max: "max",
    ultra: "ultra",
  },
  // Its program is told of no effort.
  plugin: {},
  gemini: { low: "low", medium: "medium", high: "high", xhigh: "extra" },
  local: {},
};

/** An effort by the name its agent uses; one it had none for keeps the CLI's own word. */
export function cabaAdi(m: SecimMetinleri, ajan: AjanTuru, caba: string): string {
  const adlar = ADLARI[ajan];
  const ad = Object.hasOwn(adlar, caba) ? adlar[caba] : undefined;
  return ad ? m.cabalar[ad] : caba;
}

/** "Opus 5.5 · Ekstra"; the model alone while its effort is left to the agent. */
export function modelVeCaba(
  m: SecimMetinleri,
  ajan: AjanTuru,
  model: string,
  caba: string | null,
): string {
  if (caba === null) {
    return model;
  }
  // Gemini's CLI names the two in one word.
  const ek = `-${caba}`;
  const ad = model.endsWith(ek) ? model.slice(0, -ek.length) : model;
  return `${ad} · ${cabaAdi(m, ajan, caba)}`;
}

/** "Claude · Opus 5.6 · High": also whose it is, where its name does not tell. */
export function ajanModelVeCaba(
  m: SecimMetinleri,
  { ajan, ad, caba }: { ajan: AjanTuru; ad: string | null; caba: string | null },
): string {
  const kimin = AJAN_ADLARI[ajan].ad;
  const model = modelVeCaba(m, ajan, ad ?? kimin, caba);
  return model.toLowerCase().startsWith(kimin.toLowerCase()) ? model : `${kimin} · ${model}`;
}

/** What stands for the model when the agent picks it; an effort leaves it little room. */
export function ajaninModeli(m: SecimMetinleri, ajan: AjanTuru, caba: string | null): string {
  const { ad } = AJAN_ADLARI[ajan];
  return caba === null ? m.cipVarsayilan(ad) : ad;
}

/** Whether it is a level that uses up what the account may use the soonest. */
export const enCokMu = (caba: string): boolean => caba === "max" || caba === "ultra";

import type { AgentModel } from "../protokol/uretilen/AgentModel";
import type { LocalModel } from "../protokol/uretilen/LocalModel";
import type { LocalModels } from "../protokol/uretilen/LocalModels";
import type { LocalServer } from "../protokol/uretilen/LocalServer";

/** Product names; no language translates them. */
export const SUNUCU_ADLARI: Record<LocalServer, string> = {
  ollama: "Ollama",
  lm_studio: "LM Studio",
  llama_cpp: "llama.cpp",
  vllm: "vLLM",
  jan: "Jan",
};

/** The models the user switched on; the core talks to no other. */
export function acikModeller(yerel: LocalModels | null): LocalModel[] {
  return yerel?.models.filter((model) => model.enabled) ?? [];
}

export interface SunucuGrubu {
  sunucu: LocalServer;
  adres: string;
  modeller: LocalModel[];
}

/** The models of each server together, in the order the core gave them. */
export function sunucuyaGore(modeller: readonly LocalModel[]): SunucuGrubu[] {
  const gruplar: SunucuGrubu[] = [];
  for (const model of modeller) {
    const grup = gruplar.find((aday) => aday.sunucu === model.server);
    if (grup) {
      grup.modeller.push(model);
    } else {
      gruplar.push({ sunucu: model.server, adres: model.address, modeller: [model] });
    }
  }
  return gruplar;
}

/** "Ollama, LM Studio" for the servers the models are on. */
export function sunucuAdlari(modeller: readonly LocalModel[]): string {
  return sunucuyaGore(modeller)
    .map(({ sunucu }) => SUNUCU_ADLARI[sunucu])
    .join(", ");
}

/** What `start_session` takes for a local model, as the composer keeps a choice. */
export function secimModeli(model: LocalModel): AgentModel {
  return { id: model.id, name: model.name, description: "", is_default: false };
}

const GIGABAYT = 1e9;
const MEGABAYT = 1e6;
/** From here on a decimal says nothing more. */
const TAM_SAYI = 10;

/** A model's size as the design writes it: 18 GB, 9,0 GB. */
export function boyutMetni(bayt: number, dil: string): string {
  const gb = bayt / GIGABAYT;
  const [sayi, unit] = gb >= 1 ? [gb, "gigabyte"] : [bayt / MEGABAYT, "megabyte"];
  const basamak = gb >= 1 && sayi < TAM_SAYI ? 1 : 0;
  return new Intl.NumberFormat(dil, {
    style: "unit",
    unit,
    minimumFractionDigits: basamak,
    maximumFractionDigits: basamak,
  }).format(sayi);
}

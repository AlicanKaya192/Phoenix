import { AJAN_ADLARI } from "../ortak/ajanlar";
import { modelAdi } from "../ortak/modelAdi";
import type { MemoryActor } from "../protokol/uretilen/MemoryActor";
import type { MemoryOrigin } from "../protokol/uretilen/MemoryOrigin";

/** The user's own agent by its name, any other by its product. */
export function onerenAdi({ agent, name }: MemoryActor): string {
  return name ?? AJAN_ADLARI[agent].ad;
}

/** The model that wrote a memory and when, as far as they are known. */
export function modelVeAn({ model }: MemoryOrigin, an: string): string {
  return model === null ? an : `${modelAdi(model)} · ${an}`;
}

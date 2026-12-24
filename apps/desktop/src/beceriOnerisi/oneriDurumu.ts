import { createContext } from "react";
import type { Event } from "../protokol/uretilen/Event";
import type { SkillProblem } from "../protokol/uretilen/SkillProblem";
import type { SkillSuggestionOutcome } from "../protokol/uretilen/SkillSuggestionOutcome";

/** A skill an agent made of finished work; only its own card adds it. */
export interface BeceriOnerisi {
  tur: "beceriOnerisi";
  oneriKimligi: string;
  parmakIzi: string;
  ad: string;
  /** When to use it. */
  aciklama: string;
  metin: string;
  /** `null` until the user adds it or puts it aside. */
  sonuc: SkillSuggestionOutcome | null;
}

export function gelenOneri(olay: Extract<Event, { type: "skill_suggested" }>): BeceriOnerisi {
  return {
    tur: "beceriOnerisi",
    oneriKimligi: olay.suggestion_id,
    parmakIzi: olay.fingerprint,
    ad: olay.name,
    aciklama: olay.description,
    metin: olay.text,
    sonuc: null,
  };
}

/** Adds the skill or puts it aside; resolves to why it was not added, if it was not. */
export type OneriYanitla = (oneri: BeceriOnerisi, ekle: boolean) => Promise<SkillProblem | null>;

/** `null` where the session cannot be answered from; a suggestion is then only shown. */
export const BeceriOnerisiBaglami = createContext<OneriYanitla | null>(null);

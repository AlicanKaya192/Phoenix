import { createContext } from "react";
import type { Istemci } from "../protokol/istemci";
import type { AgentAdding } from "../protokol/uretilen/AgentAdding";
import type { AgentChoice } from "../protokol/uretilen/AgentChoice";
import type { AgentSuggestionOutcome } from "../protokol/uretilen/AgentSuggestionOutcome";
import type { Event } from "../protokol/uretilen/Event";
import type { RefusedSkill } from "../protokol/uretilen/RefusedSkill";
import type { SkillSourceFinds } from "../protokol/uretilen/SkillSourceFinds";

type Olay<T extends Event["type"]> = Extract<Event, { type: T }>;

/** An agent of the user's that another one suggests; only its own card adds it. */
export interface AjanOnerisi {
  tur: "ajanOnerisi";
  oneriKimligi: string;
  parmakIzi: string;
  ad: string;
  rol: string;
  /** What the one who suggests it would let it do, and on which model. */
  secim: AgentChoice;
  /** `null` until the user adds it or puts it aside. */
  sonuc: AgentSuggestionOutcome | null;
}

/** An address on GitHub whose skills an agent wants the user to see. */
export interface BeceriKaynagi {
  tur: "beceriKaynagi";
  oneriKimligi: string;
  /** Of the address alone; Phoenix looks there only for this one. */
  adresIzi: string;
  adres: string;
  /** The user did not write the address: nobody goes there before they say so. */
  onceSor: boolean;
  /** What the last look found, with the fingerprint of the list. */
  bulunan: { parmakIzi: string; bulgu: SkillSourceFinds } | null;
  sonuc: { eklenen: string[]; eklenmeyen: RefusedSkill[] } | null;
}

export function gelenAjan(olay: Olay<"agent_suggested">): AjanOnerisi {
  return {
    tur: "ajanOnerisi",
    oneriKimligi: olay.suggestion_id,
    parmakIzi: olay.fingerprint,
    ad: olay.name,
    rol: olay.role,
    secim: { permissions: olay.permissions, runs_on: olay.runs_on, effort: olay.effort },
    sonuc: null,
  };
}

export function gelenKaynak(olay: Olay<"skill_source_suggested">): BeceriKaynagi {
  return {
    tur: "beceriKaynagi",
    oneriKimligi: olay.suggestion_id,
    adresIzi: olay.fingerprint,
    adres: olay.address,
    onceSor: olay.asks_first,
    bulunan: null,
    sonuc: null,
  };
}

/** What the cards can do; each rejects when the core refuses. */
export interface KurulumIslevleri {
  /** For the models one can choose. */
  cekirdek: Pick<Istemci, "istek">;
  /** Adds the agent as chosen, or puts it aside with `null`, and then resolves to that. */
  ajaniYanitla: (oneri: AjanOnerisi, secim: AgentChoice | null) => Promise<AgentAdding | null>;
  /** Has Phoenix go to the address; what it finds comes as an event. */
  adreseBak: (kaynak: BeceriKaynagi) => Promise<void>;
  /** Adds the picked skills, or closes the card without any; resolves to those not added. */
  becerileriEkle: (kaynak: BeceriKaynagi, kimlikler: string[]) => Promise<RefusedSkill[]>;
}

/** `null` where the session cannot be answered from; the cards are then only shown. */
export const KurulumBaglami = createContext<KurulumIslevleri | null>(null);

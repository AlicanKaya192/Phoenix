import { createContext } from "react";
import type { Oge } from "../durum/sohbet";
import type { Plan } from "./planDurumu";

/** What a plan's card can do with the panel beside the chat. */
export interface PlanPaneliIslevleri {
  /** The request of the plan that is open there. */
  acik: string | null;
  ac: (plan: Plan) => void;
}

/** `null` where a card has no panel beside it, as in the control room. */
export const PlanPaneliBaglami = createContext<PlanPaneliIslevleri | null>(null);

function planlari(ogeler: readonly Oge[]): Plan[] {
  return ogeler
    .flatMap((oge) => (oge.tur === "ajan" ? oge.parcalar : []))
    .filter((parca) => parca.tur === "plan");
}

/** The plan the panel shows: an earlier one the user went back to, or the chat's latest. */
export function gosterilenPlan(ogeler: readonly Oge[], eski: string | null): Plan | null {
  const planlar = planlari(ogeler);
  return planlar.find(({ istekKimligi }) => istekKimligi === eski) ?? planlar.at(-1) ?? null;
}

/** What to open a plan by; `null` for the latest, so that the panel goes on to the next one. */
export function eskiPlanKimligi(ogeler: readonly Oge[], { istekKimligi }: Plan): string | null {
  return planlari(ogeler).at(-1)?.istekKimligi === istekKimligi ? null : istekKimligi;
}

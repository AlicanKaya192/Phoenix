import { type Ceviriler, useMetinler } from "../../dil/dil";
import type { PlanHali } from "../planDurumu";
import { de } from "./de";
import { en } from "./en";
import { fr } from "./fr";
import { id } from "./id";
import { ja } from "./ja";
import { ko } from "./ko";
import { ptBR } from "./pt-BR";
import { ru } from "./ru";
import { type PlanMetinleri, tr } from "./tr";
import { zh } from "./zh";

export const ceviriler: Ceviriler<PlanMetinleri> = {
  tr,
  en,
  zh,
  ko,
  ja,
  de,
  "pt-BR": ptBR,
  id,
  ru,
  fr,
};

export type { PlanMetinleri };

export function usePlanMetinleri(): PlanMetinleri {
  return useMetinler(ceviriler);
}

/**
 * What the line under the composer says of the plan. While a turn runs without
 * a card that waits, what Enter does is the more useful thing to say.
 */
export function planIpucu(
  { ipucu }: PlanMetinleri,
  hal: PlanHali,
  turSuruyor: boolean,
  proje: string,
): string | null {
  if (hal === "bekliyor" || hal === "yeniden") {
    return ipucu[hal](proje);
  }
  return turSuruyor || hal === "yok" || hal === "onayli" ? null : ipucu[hal](proje);
}

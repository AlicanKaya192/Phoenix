import { type Ceviriler, useMetinler } from "../../dil/dil";
import { de } from "./de";
import { en } from "./en";
import { fr } from "./fr";
import { id } from "./id";
import { ja } from "./ja";
import { ko } from "./ko";
import { ptBR } from "./pt-BR";
import { ru } from "./ru";
import { type BilgisayarMetinleri, tr } from "./tr";
import { zh } from "./zh";

export const ceviriler: Ceviriler<BilgisayarMetinleri> = {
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

export function useBilgisayarMetinleri(): BilgisayarMetinleri {
  return useMetinler(ceviriler);
}

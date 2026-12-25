import { BelgePaneli, type BelgeYorumu } from "../belge/BelgePaneli";
import type { BelgeSecimi } from "../belge/bloklar";
import { usePlanMetinleri } from "./metinler";
import { planBasligi } from "./planBasligi";
import { planBelgesi } from "./planBelgesi";
import type { Plan } from "./planDurumu";

interface PlanPaneliProps {
  plan: Plan;
  onKapat: () => void;
  yorum?: BelgeYorumu;
  ilkSecim?: BelgeSecimi;
}

/** The plan of a card, all of it, beside the chat. */
export function PlanPaneli({ plan, onKapat, yorum, ilkSecim }: PlanPaneliProps) {
  const m = usePlanMetinleri();
  return (
    <BelgePaneli
      ad="plan"
      baslik={planBasligi(m, plan)}
      kapatma={m.kapat}
      onKapat={onKapat}
      metin={planBelgesi(plan, m)}
      ek={plan.onay === null && m.kabuk}
      yorum={yorum}
      ilkSecim={ilkSecim}
    />
  );
}

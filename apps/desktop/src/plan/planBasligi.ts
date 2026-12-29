import type { PlanMetinleri } from "./metinler";
import type { Plan } from "./planDurumu";

/** How a plan stands, as its card and its panel are called. */
export function planBasligi(m: PlanMetinleri, { onay, kaynak, onceki }: Plan): string {
  if (onay === null) {
    return onceki ? m.degisti : m.bekliyor;
  }
  if (onay) {
    return m.onaylandi;
  }
  if (kaynak === "desktop" || kaynak === "phone") {
    return m.reddedildi;
  }
  return kaynak === "plan" ? m.geriCekildi : m.onaylanmadi;
}

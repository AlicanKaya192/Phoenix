import { Simge } from "../ortak/Simge";
import type { LocalNotice } from "../protokol/uretilen/LocalNotice";
import { useYerelMetinleri } from "./metinler";
import "./yerel.css";

/** Said about a reply that is whole all the same. */
const BILGILER: readonly LocalNotice[] = ["history_shortened", "length_limit", "tool_call_ignored"];

/** What a local model's reply does not say itself: that it broke off, or a tool it asked for. */
export function YerelBildirim({ bildirim }: { bildirim: LocalNotice }) {
  const m = useYerelMetinleri();
  const bilgi = BILGILER.includes(bildirim);
  return (
    <div className="yer-bildirim" role={bilgi ? "note" : "alert"}>
      <Simge
        ad={bilgi ? "info" : "alert"}
        boyut={14}
        renk={bilgi ? "var(--muted)" : "var(--warn)"}
      />
      <span>{m.bildirimler[bildirim]}</span>
    </div>
  );
}

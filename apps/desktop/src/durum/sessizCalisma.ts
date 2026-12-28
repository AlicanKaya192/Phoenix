import { sonTur } from "../ada/adimlar";
import type { Event } from "../protokol/uretilen/Event";

/** What the agent does while nothing new stands in the chat. */
export type SessizCalisma = "dusunuyor" | "calisiyor";

/**
 * What to say of the turn in `olaylar` that runs; `null` while the chat shows it itself: words that
 * grow, a call that runs or waits for the user, or agents that are paused.
 */
export function sessizCalisma(olaylar: readonly Event[]): SessizCalisma | null {
  const surenler = new Set<string>();
  let yaziyor = false;
  let soyledi = false;
  let askida = false;
  for (const olay of sonTur(olaylar)) {
    switch (olay.type) {
      case "tool_started":
        surenler.add(olay.tool_use_id);
        break;
      case "tool_finished":
        surenler.delete(olay.tool_use_id);
        soyledi = false;
        break;
      case "assistant_typing":
        yaziyor = true;
        break;
      case "assistant_text":
        soyledi = true;
        break;
      case "agent_suspended":
        askida = true;
        break;
      case "agent_resumed":
        askida = false;
        break;
    }
  }
  if (askida || surenler.size > 0 || yaziyor) {
    return null;
  }
  // After its words it prepares its next step, such as a long file, or comes to its end.
  return soyledi ? "calisiyor" : "dusunuyor";
}

import { sonTur } from "../ada/adimlar";
import type { Event } from "../protokol/uretilen/Event";

/** What the agent does while nothing new stands in the chat. */
export type SessizCalisma = "dusunuyor" | "calisiyor";

/**
 * What to say of the turn in `olaylar` that runs; `null` while the chat shows it itself: its words, a
 * call that runs or waits for the user, or agents that are paused.
 */
export function sessizCalisma(olaylar: readonly Event[]): SessizCalisma | null {
  const surenler = new Set<string>();
  let yaziyor: "cevap" | "dosya" | null = null;
  let askida = false;
  for (const olay of sonTur(olaylar)) {
    switch (olay.type) {
      case "tool_started":
        surenler.add(olay.tool_use_id);
        break;
      case "tool_finished":
        surenler.delete(olay.tool_use_id);
        yaziyor = null;
        break;
      // After its last word the turn only comes to its end.
      case "assistant_text":
      case "assistant_typing":
        yaziyor = "cevap";
        break;
      case "tool_typing":
        yaziyor = "dosya";
        break;
      case "agent_suspended":
        askida = true;
        break;
      case "agent_resumed":
        askida = false;
        break;
    }
  }
  if (askida || surenler.size > 0 || yaziyor === "cevap") {
    return null;
  }
  return yaziyor === "dosya" ? "calisiyor" : "dusunuyor";
}

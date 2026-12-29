import type { Event } from "../protokol/uretilen/Event";

/** Whether the last thing heard of the session's turn is that it started. */
function turSuruyorMu(olaylar: readonly Event[]): boolean {
  for (let sira = olaylar.length - 1; sira >= 0; sira -= 1) {
    switch (olaylar[sira]?.type) {
      case "user_message":
      case "handoff_delivered":
      case "turn_continued":
        return true;
      case "turn_finished":
      case "agent_lost":
      case "session_ended":
        return false;
    }
  }
  return false;
}

/** How many agents work now; one that waits for an answer of the user's is among them. */
export function calisanSayisi(olaylar: ReadonlyMap<string, readonly Event[]>): number {
  return [...olaylar.values()].filter(turSuruyorMu).length;
}

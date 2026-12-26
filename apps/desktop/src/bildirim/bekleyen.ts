import type { Event } from "../protokol/uretilen/Event";

/** What the user is told of a chat: it waits for them, it failed, or it is done. */
export type BildirimTuru = "onay" | "hata" | "bitti";

/** An agent that was lost at work is asked about without a number of its own. */
const KOPMA = "kopma";

/** What a chat waits for as it stands now; `null` while its agent works or nothing is new. */
export function bekleyen(olaylar: readonly Event[]): BildirimTuru | null {
  const sorulanlar = new Set<string>();
  let son: BildirimTuru | null = null;
  for (const olay of olaylar) {
    switch (olay.type) {
      case "permission_requested":
        // A request a rule settles carries no fingerprint; nobody is asked.
        if (olay.fingerprint !== "") {
          sorulanlar.add(olay.request_id);
        }
        break;
      case "question_asked":
      case "secret_requested":
      case "plan_proposed":
        sorulanlar.add(olay.request_id);
        break;
      case "permission_resolved":
      case "question_answered":
      case "secret_resolved":
      case "plan_resolved":
        sorulanlar.delete(olay.request_id);
        break;
      case "agent_lost":
        if (olay.interrupted.length > 0) {
          sorulanlar.add(KOPMA);
        }
        break;
      case "interrupted_settled":
        sorulanlar.delete(KOPMA);
        break;
      case "user_message":
      case "turn_continued":
      case "handoff_delivered":
        son = null;
        break;
      case "turn_finished":
        sorulanlar.clear();
        son = olay.is_error ? "hata" : "bitti";
        break;
      case "session_ended":
        sorulanlar.clear();
        son = olay.reason === "agent_exited" ? "hata" : null;
        break;
    }
  }
  return sorulanlar.size > 0 ? "onay" : son;
}

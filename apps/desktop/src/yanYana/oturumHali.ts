import type { Event } from "../protokol/uretilen/Event";

/** The card about calls that were cut off has no request of its own; the core's ids are hex. */
const KOPMA = "kopma";

/** `onay` waits for the user, `sira` for a free place, `askida` until everything goes on. */
export type OturumHali = "calisiyor" | "onay" | "sira" | "askida" | "bosta" | "bitti";

/**
 * What a session does, from its events. `calisiyor` is what the session list
 * says; until the record of a running one is here, what it does is not known.
 */
export function oturumHali(olaylar: readonly Event[], calisiyor: boolean): OturumHali | null {
  if (olaylar.length === 0 && calisiyor) {
    return null;
  }
  let bitti = !calisiyor;
  let turSuruyor = false;
  let sirada = false;
  let askida = false;
  const acikKartlar = new Set<string>();
  for (const olay of olaylar) {
    switch (olay.type) {
      case "session_started":
        bitti = false;
        break;
      case "turn_waiting":
        sirada = true;
        break;
      case "user_message":
      case "handoff_delivered":
      case "turn_continued":
        bitti = false;
        sirada = false;
        turSuruyor = true;
        break;
      case "turn_finished":
        turSuruyor = false;
        break;
      case "permission_requested":
        // A request a rule settles carries no fingerprint; nobody is asked.
        if (olay.fingerprint !== "") {
          acikKartlar.add(olay.request_id);
        }
        break;
      case "secret_requested":
      case "question_asked":
      case "plan_proposed":
        acikKartlar.add(olay.request_id);
        break;
      case "permission_resolved":
      case "secret_resolved":
      case "question_answered":
      case "plan_resolved":
        acikKartlar.delete(olay.request_id);
        break;
      case "agent_lost":
        turSuruyor = false;
        askida = false;
        acikKartlar.clear();
        // The user says what becomes of the calls that were cut off.
        if (olay.interrupted.length > 0) {
          acikKartlar.add(KOPMA);
        }
        break;
      case "interrupted_settled":
        acikKartlar.delete(KOPMA);
        break;
      case "agent_suspended":
        askida = true;
        break;
      case "agent_resumed":
        askida = false;
        break;
      case "session_ended":
        bitti = true;
        turSuruyor = false;
        sirada = false;
        askida = false;
        acikKartlar.clear();
        break;
    }
  }
  if (bitti) {
    return "bitti";
  }
  if (acikKartlar.size > 0) {
    return "onay";
  }
  if (askida) {
    return "askida";
  }
  if (turSuruyor) {
    return "calisiyor";
  }
  return sirada ? "sira" : "bosta";
}

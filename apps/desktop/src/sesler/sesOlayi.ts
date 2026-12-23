import type { Event } from "../protokol/uretilen/Event";
import type { SesOlayi } from "./sesAyari";

/** Which of the sounds an event calls for; `null` for most. */
export function sesOlayi(olay: Event): SesOlayi | null {
  switch (olay.type) {
    case "permission_requested":
      // A request a rule settles carries no fingerprint; nobody is asked.
      return olay.fingerprint === "" ? null : "onay";
    case "question_asked":
    case "secret_requested":
    case "plan_proposed":
      return "onay";
    case "agent_lost":
      return olay.interrupted.length > 0 ? "onay" : null;
    case "turn_finished":
      return olay.is_error ? "hata" : "bitti";
    case "session_ended":
      return olay.reason === "agent_exited" ? "hata" : null;
    case "handoff_received":
      return "mesaj";
    default:
      return null;
  }
}

/** Events this close together make one sound. */
export const TOPLAMA_MS = 150;
/** From one sound to the next; what comes in between waits and makes one sound too. */
export const ARA_MS = 2_000;

/** Turns any number of events into as few sounds as can be told apart. */
export class SesToplayici {
  readonly #cal: (olay: SesOlayi) => void;
  #bekleyen: SesOlayi | null = null;
  #zaman: ReturnType<typeof setTimeout> | undefined;
  #sonrakiEnErken = 0;

  constructor(cal: (olay: SesOlayi) => void) {
    this.#cal = cal;
  }

  /** The most pressing of the events that wait is the one that is heard. */
  ekle(olay: SesOlayi): void {
    if (this.#bekleyen === null || oncelik(olay) < oncelik(this.#bekleyen)) {
      this.#bekleyen = olay;
    }
    this.#zaman ??= setTimeout(
      () => this.#ses(),
      Math.max(TOPLAMA_MS, this.#sonrakiEnErken - Date.now()),
    );
  }

  /** Forgets what waits. */
  birak(): void {
    clearTimeout(this.#zaman);
    this.#zaman = undefined;
    this.#bekleyen = null;
  }

  #ses(): void {
    const olay = this.#bekleyen;
    this.birak();
    if (olay !== null) {
      this.#sonrakiEnErken = Date.now() + ARA_MS;
      this.#cal(olay);
    }
  }
}

/** The more someone has to act on it, the sooner it is heard. */
const ONCELIK: Record<SesOlayi, number> = { onay: 0, hata: 1, bitti: 2, mesaj: 3 };

function oncelik(olay: SesOlayi): number {
  return ONCELIK[olay];
}

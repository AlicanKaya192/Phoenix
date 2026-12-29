import type { Event } from "../protokol/uretilen/Event";
import type { SessionSummary } from "../protokol/uretilen/SessionSummary";

/** What is passed by while it is written has no place on record. */
const YERSIZ = 0;

/** A chat's record with what came later or was missed; each event stands in it once. */
export function kayitlariBirlestir(eski: readonly Event[], yeni: readonly Event[]): Event[] {
  const bilinen = new Set(eski.map(({ seq }) => seq));
  const eklenen = yeni.filter(({ seq }) => seq === YERSIZ || !bilinen.has(seq));
  if (eklenen.length === 0) {
    return eski as Event[];
  }
  const kalici = [...eski, ...eklenen].filter(({ seq }) => seq !== YERSIZ);
  return kalici.sort((bir, oteki) => bir.seq - oteki.seq);
}

export function sonSira(olaylar: readonly Event[]): number {
  return olaylar.reduce((son, { seq }) => Math.max(son, seq), 0);
}

export interface Proje {
  /** Its folder; `null` for the chats without a project. */
  klasor: string | null;
  sohbetler: SessionSummary[];
}

/** The one last used first. What stands in another chat is left out. */
export function gorunenSohbetler(sohbetler: readonly SessionSummary[]): SessionSummary[] {
  return [...sohbetler]
    .filter(({ thread_of, beside_session, under }) => !thread_of && (!beside_session || under))
    .sort((bir, oteki) => oteki.last_event_at_ms - bir.last_event_at_ms);
}

/** The chats by their folder, the one last used first. */
export function projelereAyir(sohbetler: readonly SessionSummary[]): Proje[] {
  const projeler = new Map<string | null, SessionSummary[]>();
  for (const sohbet of gorunenSohbetler(sohbetler)) {
    const klasor = sohbet.scratch ? null : sohbet.cwd;
    projeler.set(klasor, [...(projeler.get(klasor) ?? []), sohbet]);
  }
  return [...projeler].map(([klasor, ait]) => ({ klasor, sohbetler: ait }));
}

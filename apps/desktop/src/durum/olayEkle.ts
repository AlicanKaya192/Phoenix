import type { Event } from "../protokol/uretilen/Event";

/** Every session's events with one more. */
export function olayEkle(
  onceki: ReadonlyMap<string, readonly Event[]>,
  olay: Event,
): Map<string, Event[]> {
  const sonraki = new Map(onceki) as Map<string, Event[]>;
  sonraki.set(olay.session_id, [...yazilaniBirak(onceki.get(olay.session_id) ?? [], olay), olay]);
  return sonraki;
}

/** A reply being written passes by whole each time; the next one, or its end, takes its place. */
function yazilaniBirak(olaylar: readonly Event[], yeni: Event): readonly Event[] {
  const yerineGecer =
    yeni.type === "assistant_typing" ||
    yeni.type === "assistant_text" ||
    yeni.type === "turn_finished" ||
    yeni.type === "agent_lost" ||
    yeni.type === "session_ended";
  return yerineGecer ? olaylar.filter((olay) => olay.type !== "assistant_typing") : olaylar;
}

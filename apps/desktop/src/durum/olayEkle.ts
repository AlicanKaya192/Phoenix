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

const CEVAP = ["assistant_typing"] as const;
const CAGRI = ["tool_typing"] as const;
const HEPSI = [...CEVAP, ...CAGRI] as const;

/** What is being written passes by whole each time; these take its place. */
const YERINE_GECER: { [tur in Event["type"]]?: readonly Event["type"][] } = {
  assistant_typing: HEPSI,
  tool_typing: HEPSI,
  assistant_text: CEVAP,
  tool_started: CAGRI,
  turn_finished: HEPSI,
  agent_lost: HEPSI,
  session_ended: HEPSI,
};

function yazilaniBirak(olaylar: readonly Event[], yeni: Event): readonly Event[] {
  const gidenler = YERINE_GECER[yeni.type];
  return gidenler?.some((tur) => olaylar.some(({ type }) => type === tur))
    ? olaylar.filter(({ type }) => !gidenler.includes(type))
    : olaylar;
}

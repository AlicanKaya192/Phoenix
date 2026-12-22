import type { Event } from "../protokol/uretilen/Event";

export interface DevirSonucu {
  durum: "bekliyor" | "teslim" | "hata";
  not: string;
  /** When it reached the agent; `null` until then. */
  teslimMs: number | null;
  /** The receiver had stopped and was continued for this work. */
  surduruldu: boolean;
}

/**
 * The agent's last reply of a finished turn, which is what a handoff
 * carries; the core picks the same one from the same record.
 */
export function sonBitenCevap(olaylar: readonly Event[]): string | null {
  let biten: string | null = null;
  let suren: string | null = null;
  for (const olay of olaylar) {
    if (olay.type === "assistant_text") {
      suren = olay.text;
    } else if (olay.type === "turn_finished" && suren !== null) {
      biten = suren;
      suren = null;
    }
  }
  return biten;
}

/** How a handoff went, read from the receiver's record; `null` while that is not here. */
export function devirSonucu(aliciKaydi: readonly Event[], kimlik: string): DevirSonucu | null {
  const sira = aliciKaydi.findIndex(
    (olay) => olay.type === "handoff_received" && olay.handoff_id === kimlik,
  );
  const alinan = aliciKaydi[sira];
  if (alinan?.type !== "handoff_received") {
    return null;
  }
  const sonOmurOlayi = aliciKaydi
    .slice(0, sira)
    .filter((olay) => olay.type === "session_started" || olay.type === "session_ended")
    .at(-1);
  const bitis = aliciKaydi
    .slice(sira)
    .find(
      (olay) =>
        (olay.type === "handoff_delivered" || olay.type === "handoff_failed") &&
        olay.handoff_id === kimlik,
    );
  const teslim = bitis?.type === "handoff_delivered";
  return {
    durum: teslim ? "teslim" : bitis ? "hata" : "bekliyor",
    not: alinan.note,
    teslimMs: teslim ? bitis.at_ms : null,
    surduruldu: sonOmurOlayi?.type === "session_ended",
  };
}

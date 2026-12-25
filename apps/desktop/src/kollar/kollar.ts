import { createContext, useContext } from "react";
import type { Event } from "../protokol/uretilen/Event";
import type { ThreadOutcome } from "../protokol/uretilen/ThreadOutcome";
import { oturumHali } from "../yanYana/oturumHali";

/** A piece of the chat's work that an agent of its own does beside it. */
export interface Kol {
  /** The thread's own session. */
  kimlik: string;
  baslik: string;
}

/** `sira` waits for a free place, `askida` until everything goes on. */
export type KolHali = "calisiyor" | "onay" | "sira" | "askida" | "bitti" | "hata" | "durduruldu";

/** The threads a chat has started, in their order. */
export function kollar(olaylar: readonly Event[]): Kol[] {
  return olaylar.flatMap((olay) =>
    olay.type === "thread_started" ? [{ kimlik: olay.thread_session_id, baslik: olay.title }] : [],
  );
}

const SONUC_HALI: Record<ThreadOutcome, KolHali> = {
  finished: "bitti",
  failed: "hata",
  stopped: "durduruldu",
};

/**
 * What a thread does. What it does now comes before how its piece came out:
 * the user may have written in it since.
 *
 * `asil` are the events of its chat, `olaylar` its own.
 */
export function kolHali(
  { kimlik }: Kol,
  asil: readonly Event[],
  olaylar: readonly Event[],
  calisiyor: boolean,
): KolHali {
  const sonuc =
    asil
      .flatMap((olay) =>
        olay.type === "thread_answered" && olay.thread_session_id === kimlik
          ? [SONUC_HALI[olay.outcome]]
          : [],
      )
      .at(-1) ?? null;
  const simdi = oturumHali(olaylar, calisiyor);
  if (simdi === null) {
    // Its record is not here yet.
    return sonuc ?? "calisiyor";
  }
  if (simdi === "bosta" || simdi === "bitti") {
    return sonuc ?? (simdi === "bosta" ? "sira" : "durduruldu");
  }
  return simdi;
}

/** Whether the user still has something to expect of it. */
export function surenKolMu(hal: KolHali): boolean {
  return hal === "calisiyor" || hal === "onay" || hal === "sira" || hal === "askida";
}

/** What the rows of a chat know of its threads. */
export interface KolIslevleri {
  hal: (kol: Kol) => KolHali;
  ac: (kimlik: string) => void;
  /** The one the panel shows. */
  acik: string | null;
}

export const KolBaglami = createContext<KolIslevleri | null>(null);

export function useKollar(): KolIslevleri | null {
  return useContext(KolBaglami);
}

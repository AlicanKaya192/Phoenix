import { useCallback, useEffect, useState } from "react";
import type { AjanTuru } from "../ortak/ajanlar";
import type { Istemci } from "../protokol/istemci";
import type { SuggestedSession } from "../protokol/uretilen/SuggestedSession";
import type { GeciciKlasor } from "./SohbetAcilisi";

/**
 * Codex does not ask before it reads, and Gemini searches files only through
 * commands, so the core cannot keep them in a folder. A plugin's agent need not ask at all.
 */
export function projesizCalisirMi(ajan: AjanTuru): boolean {
  return ajan === "claude" || ajan === "local";
}

interface Projesiz {
  /** The next session starts without a project. */
  acik: boolean;
  klasor: GeciciKlasor;
  /** Asks the core for the folder; the same one until a session starts in it. */
  ac: () => void;
  kapat: () => void;
}

export function useProjesiz(cekirdek: Pick<Istemci, "istek">): Projesiz {
  const [klasor, setKlasor] = useState<GeciciKlasor | null>(null);
  const ac = useCallback(() => {
    setKlasor({ durum: "hazirlaniyor" });
    cekirdek
      .istek({ method: "scratch_folder" })
      .then((cevap): GeciciKlasor => {
        return cevap.type === "scratch_folder"
          ? { durum: "hazir", yol: cevap.path }
          : { durum: "olmadi" };
      })
      .catch((hata: unknown): GeciciKlasor => {
        console.error("phoenix: the core made no temporary folder", hata);
        return { durum: "olmadi" };
      })
      // The user may have gone back to a project meanwhile.
      .then((sonuc) => setKlasor((onceki) => onceki && sonuc));
  }, [cekirdek]);
  const kapat = useCallback(() => setKlasor(null), []);
  return { acik: klasor !== null, klasor: klasor ?? { durum: "hazirlaniyor" }, ac, kapat };
}

const ONERI_YOK: readonly SuggestedSession[] = [];

/** The sessions the core suggests to go on with, read each time they come into sight. */
export function useOneriler(
  cekirdek: Pick<Istemci, "istek">,
  gorunur: boolean,
): readonly SuggestedSession[] {
  const [oneriler, setOneriler] = useState(ONERI_YOK);
  useEffect(() => {
    if (!gorunur) {
      return;
    }
    let gecerli = true;
    cekirdek
      .istek({ method: "suggest_sessions" })
      .then((cevap) => {
        if (gecerli && cevap.type === "suggestions") {
          setOneriler(cevap.suggestions);
        }
      })
      .catch((hata: unknown) => {
        console.error("phoenix: no suggestions could be read", hata);
      });
    return () => {
      gecerli = false;
    };
  }, [cekirdek, gorunur]);
  return gorunur ? oneriler : ONERI_YOK;
}

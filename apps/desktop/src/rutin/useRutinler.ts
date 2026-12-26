import { useCallback, useEffect, useState } from "react";
import { BaglantiKoptu, IstekHatasi, type Istemci } from "../protokol/istemci";
import type { RoutineListing } from "../protokol/uretilen/RoutineListing";
import type { RoutineReply } from "../protokol/uretilen/RoutineReply";
import type { RoutineRequest } from "../protokol/uretilen/RoutineRequest";

/** A run goes on by itself; the core says so only when it is asked. */
export const BAKMA_ARASI_MS = 10_000;
/** While one goes on, so that no question stands there after its answer. */
export const ACIKKEN_MS = 2_000;

export interface Rutinler {
  /** `null` until the core has said. */
  liste: RoutineListing | null;
  okunamadi: boolean;
  /** `null` when the core did not answer. */
  iste: (istek: RoutineRequest) => Promise<RoutineReply | null>;
  yenile: () => Promise<void>;
}

/** The routines and their runs as the core has them, looked at again and again. */
export function useRutinler(cekirdek: Pick<Istemci, "istek">): Rutinler {
  const [liste, setListe] = useState<RoutineListing | null>(null);
  const [okunamadi, setOkunamadi] = useState(false);
  const iste = useCallback(
    async (request: RoutineRequest): Promise<RoutineReply | null> => {
      try {
        const cevap = await cekirdek.istek({ method: "routines", params: { request } });
        if (cevap.type !== "routines") {
          return null;
        }
        if (cevap.reply.kind === "listing") {
          setListe(cevap.reply.listing);
          setOkunamadi(false);
        }
        return cevap.reply;
      } catch (hata) {
        if (hata instanceof IstekHatasi || hata instanceof BaglantiKoptu) {
          return null;
        }
        throw hata;
      }
    },
    [cekirdek],
  );
  const yenile = useCallback(async () => {
    if ((await iste({ kind: "look" })) === null) {
      setOkunamadi(true);
    }
  }, [iste]);
  const suren = liste?.runs.some(({ outcome }) => outcome === "running") ?? false;
  useEffect(() => void yenile(), [yenile]);
  useEffect(() => {
    const zaman = setInterval(() => void yenile(), suren ? ACIKKEN_MS : BAKMA_ARASI_MS);
    return () => clearInterval(zaman);
  }, [yenile, suren]);
  return { liste, okunamadi, iste, yenile };
}

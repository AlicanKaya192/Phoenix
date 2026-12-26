import { useCallback, useEffect, useState } from "react";
import { BaglantiKoptu, IstekHatasi, type Istemci } from "../protokol/istemci";
import type { TriggerListing } from "../protokol/uretilen/TriggerListing";
import type { TriggerReply } from "../protokol/uretilen/TriggerReply";
import type { TriggerRequest } from "../protokol/uretilen/TriggerRequest";

/** A hook runs by itself; the core says so only when it is asked. */
export const BAKMA_ARASI_MS = 10_000;

export interface Tetikler {
  /** `null` until the core has said. */
  liste: TriggerListing | null;
  okunamadi: boolean;
  /** `null` when the core did not answer. */
  iste: (istek: TriggerRequest) => Promise<TriggerReply | null>;
  yenile: () => Promise<void>;
}

/** What the user has set up; looked at again and again while `izler`, else once at each change of it. */
export function useTetikler(cekirdek: Pick<Istemci, "istek">, izler: boolean): Tetikler {
  const [liste, setListe] = useState<TriggerListing | null>(null);
  const [okunamadi, setOkunamadi] = useState(false);
  const iste = useCallback(
    async (request: TriggerRequest): Promise<TriggerReply | null> => {
      try {
        const cevap = await cekirdek.istek({ method: "triggers", params: { request } });
        if (cevap.type !== "triggers") {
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
  useEffect(() => {
    void yenile();
    if (izler) {
      const zaman = setInterval(() => void yenile(), BAKMA_ARASI_MS);
      return () => clearInterval(zaman);
    }
  }, [yenile, izler]);
  return { liste, okunamadi, iste, yenile };
}

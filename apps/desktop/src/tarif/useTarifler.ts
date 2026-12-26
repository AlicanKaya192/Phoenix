import { useCallback, useEffect, useState } from "react";
import { BaglantiKoptu, IstekHatasi, type Istemci } from "../protokol/istemci";
import type { RecipeListing } from "../protokol/uretilen/RecipeListing";
import type { RecipeReply } from "../protokol/uretilen/RecipeReply";
import type { RecipeRequest } from "../protokol/uretilen/RecipeRequest";

/** A batch goes on by itself; the core says so only when it is asked. */
export const BAKMA_ARASI_MS = 5_000;

export interface Tarifler {
  /** `null` until the core has said. */
  liste: RecipeListing | null;
  okunamadi: boolean;
  /** `null` when the core did not answer. */
  iste: (istek: RecipeRequest) => Promise<RecipeReply | null>;
  yenile: () => Promise<void>;
}

/** The recipes and the batches as the core has them, looked at again and again. */
export function useTarifler(cekirdek: Pick<Istemci, "istek">): Tarifler {
  const [liste, setListe] = useState<RecipeListing | null>(null);
  const [okunamadi, setOkunamadi] = useState(false);
  const iste = useCallback(
    async (request: RecipeRequest): Promise<RecipeReply | null> => {
      try {
        const cevap = await cekirdek.istek({ method: "recipes", params: { request } });
        if (cevap.type !== "recipes") {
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
    const zaman = setInterval(() => void yenile(), BAKMA_ARASI_MS);
    return () => clearInterval(zaman);
  }, [yenile]);
  return { liste, okunamadi, iste, yenile };
}

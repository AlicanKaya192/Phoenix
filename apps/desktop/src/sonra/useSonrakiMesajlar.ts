import { useCallback, useEffect, useState } from "react";
import { BaglantiKoptu, IstekHatasi, type Istemci } from "../protokol/istemci";
import type { LaterReply } from "../protokol/uretilen/LaterReply";
import type { LaterRequest } from "../protokol/uretilen/LaterRequest";

/** A message goes out by itself; the core says so only when it is asked. */
export const BAKMA_ARASI_MS = 10_000;

export type SonrakiListe = Extract<LaterReply, { kind: "listing" }>;

export interface SonrakiMesajlarDurumu {
  /** `null` until the core has said, and without a chat. */
  liste: SonrakiListe | null;
  /** `null` when the core did not answer. */
  iste: (istek: LaterRequest) => Promise<LaterReply | null>;
}

/**
 * What waits to be sent in a chat. `gidenler` is how many messages its record
 * has: with a new one the list may be shorter.
 */
export function useSonrakiMesajlar(
  cekirdek: Pick<Istemci, "istek">,
  oturum: string | null,
  gidenler: number,
): SonrakiMesajlarDurumu {
  const [gelen, setGelen] = useState<{ oturum: string; liste: SonrakiListe } | null>(null);
  const iste = useCallback(
    async (request: LaterRequest): Promise<LaterReply | null> => {
      try {
        const cevap = await cekirdek.istek({ method: "later_messages", params: { request } });
        if (cevap.type !== "later_messages") {
          return null;
        }
        const { reply } = cevap;
        if (reply.kind === "listing" && oturum !== null) {
          setGelen({ oturum, liste: reply });
        }
        return reply;
      } catch (hata) {
        if (hata instanceof IstekHatasi || hata instanceof BaglantiKoptu) {
          return null;
        }
        throw hata;
      }
    },
    [cekirdek, oturum],
  );
  // biome-ignore lint/correctness/useExhaustiveDependencies: a message that was sent is a reason to look
  useEffect(() => {
    if (oturum === null) {
      return;
    }
    const bak = () => void iste({ kind: "look", session_id: oturum });
    bak();
    const zaman = setInterval(bak, BAKMA_ARASI_MS);
    return () => clearInterval(zaman);
  }, [iste, oturum, gidenler]);
  return { liste: gelen?.oturum === oturum ? (gelen?.liste ?? null) : null, iste };
}

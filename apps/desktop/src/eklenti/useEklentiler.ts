import { useCallback, useEffect, useState } from "react";
import { BaglantiKoptu, IstekHatasi, type Istemci } from "../protokol/istemci";
import type { Plugin } from "../protokol/uretilen/Plugin";
import type { PluginReply } from "../protokol/uretilen/PluginReply";
import type { PluginRequest } from "../protokol/uretilen/PluginRequest";

/** A program may end by itself; the core says so only when it is asked. */
const BAKMA_ARASI_MS = 5_000;

export interface Eklentiler {
  /** `null` until the core has said. */
  liste: Plugin[] | null;
  okunamadi: boolean;
  /** `null` when the core did not answer. */
  iste: (istek: PluginRequest) => Promise<PluginReply | null>;
  yenile: () => Promise<void>;
}

/** The plugins as they stand, looked at again and again while the page is open. */
export function useEklentiler(cekirdek: Pick<Istemci, "istek">): Eklentiler {
  const [liste, setListe] = useState<Plugin[] | null>(null);
  const [okunamadi, setOkunamadi] = useState(false);
  const iste = useCallback(
    async (request: PluginRequest): Promise<PluginReply | null> => {
      try {
        const cevap = await cekirdek.istek({ method: "plugins", params: { request } });
        if (cevap.type !== "plugins") {
          return null;
        }
        if (cevap.reply.kind === "plugins") {
          setListe(cevap.reply.plugins);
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
    if ((await iste({ kind: "list" })) === null) {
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

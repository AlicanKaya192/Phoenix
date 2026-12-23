import { useCallback, useState } from "react";
import { IstekHatasi, type Istemci } from "../protokol/istemci";
import type { AgentLimits } from "../protokol/uretilen/AgentLimits";
import type { EsikSecimi } from "./BaglamPenceresi";

interface SikistirmaEsigi {
  /** Absent until it is read. */
  esik: EsikSecimi | undefined;
  oku: () => Promise<void>;
}

/** Where Claude and Codex sum chats up by themselves; read each time it is looked at. */
export function useSikistirmaEsigi(cekirdek: Pick<Istemci, "istek">): SikistirmaEsigi {
  const [sinirlar, setSinirlar] = useState<AgentLimits | null>(null);

  const oku = useCallback(async () => {
    try {
      const cevap = await cekirdek.istek({ method: "get_agent_limits" });
      if (cevap.type === "agent_limits") {
        setSinirlar(cevap.limits);
      }
    } catch (hata) {
      if (!(hata instanceof IstekHatasi)) {
        throw hata;
      }
    }
  }, [cekirdek]);

  const sec = async (tokens: number | null) => {
    if (!sinirlar) {
      return;
    }
    const { compact_at_tokens: _, ...oteki } = sinirlar;
    const limits = { ...oteki, ...(tokens !== null && { compact_at_tokens: tokens }) };
    setSinirlar(limits);
    try {
      await cekirdek.istek({ method: "set_agent_limits", params: { limits } });
    } catch (hata) {
      if (!(hata instanceof IstekHatasi)) {
        throw hata;
      }
      // What the core has is what holds.
      await oku();
    }
  };

  return {
    esik: sinirlar
      ? { secili: sinirlar.compact_at_tokens ?? null, onSec: (tokens) => void sec(tokens) }
      : undefined,
    oku,
  };
}

import { useEffect } from "react";
import type { Istemci } from "../protokol/istemci";
import type { AgentQuota } from "../protokol/uretilen/AgentQuota";

/** An answer younger than this is not asked for again when the user comes back. */
const TAZE_MS = 2 * 60_000;
const ARALIK_MS = 5 * 60_000;

/**
 * Asks the agents' own CLIs how much is used, without a turn: once `hazir`, when the
 * user comes back to the window, and now and then while it can be seen. Between the
 * turns nothing else would tell.
 */
export function useKotaSor(
  cekirdek: Pick<Istemci, "istek">,
  hazir: boolean,
  onKotalar: (kotalar: AgentQuota[]) => void,
): void {
  useEffect(() => {
    if (!hazir) {
      return;
    }
    let sonMs = 0;
    const sor = async () => {
      if (document.visibilityState === "hidden" || Date.now() - sonMs < TAZE_MS) {
        return;
      }
      sonMs = Date.now();
      try {
        const cevap = await cekirdek.istek({
          method: "ask_agent_quota",
          params: { utc_offset_mins: -new Date().getTimezoneOffset() },
        });
        if (cevap.type === "agent_quota") {
          onKotalar(cevap.quotas);
        }
      } catch (hata) {
        // What was last known stays, with its age beside it.
        console.error("phoenix: the usage could not be asked for", hata);
      }
    };
    const geldi = () => void sor();
    geldi();
    const zamanlayici = setInterval(geldi, ARALIK_MS);
    window.addEventListener("focus", geldi);
    return () => {
      clearInterval(zamanlayici);
      window.removeEventListener("focus", geldi);
    };
  }, [cekirdek, hazir, onKotalar]);
}

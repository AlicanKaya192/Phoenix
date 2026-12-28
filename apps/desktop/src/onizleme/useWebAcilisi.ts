import { useEffect, useMemo, useRef } from "react";
import { sonTur } from "../ada/adimlar";
import type { Event } from "../protokol/uretilen/Event";
import { type WebIsi, webAnahtari, webIsi, webKendiAcilir } from "./webIsi";

interface WebAcilisi {
  oturum: string | null;
  /** The events of the open chat while its agent works; `null` otherwise. */
  olaylar: readonly Event[] | null;
  /** What stands beside the chat: what the user opened there is never taken away. */
  yan: "bos" | "web" | "baska";
  onAc: (is: WebIsi) => void;
}

/**
 * Shows what the agent opens on the web once by itself; closed by the user, it stays closed.
 * Where the user has something else open, it waits for the agent's next step after that is closed.
 */
export function useWebAcilisi({ oturum, olaylar, yan, onAc }: WebAcilisi): void {
  const is = useMemo(() => olaylar && webIsi(sonTur(olaylar)), [olaylar]);
  const gorulen = useRef(new Set<string>());
  const son = useRef({ yan, onAc });
  son.current = { yan, onAc };
  useEffect(() => {
    if (!is || oturum === null) {
      return;
    }
    const anahtar = webAnahtari(oturum, is);
    if (gorulen.current.has(anahtar) || son.current.yan === "baska") {
      return;
    }
    gorulen.current.add(anahtar);
    if (son.current.yan === "bos" && webKendiAcilir()) {
      son.current.onAc(is);
    }
  }, [is, oturum]);
}

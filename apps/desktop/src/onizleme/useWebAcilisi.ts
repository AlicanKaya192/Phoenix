import { useEffect, useMemo, useRef } from "react";
import { sonTur } from "../ada/adimlar";
import type { Event } from "../protokol/uretilen/Event";
import { type WebIsi, webAnahtari, webIsi, webKendiAcilir } from "./webIsi";

interface WebAcilisi {
  oturum: string | null;
  /** The events of the open chat while its agent works; `null` otherwise. */
  olaylar: readonly Event[] | null;
  /** Nothing stands beside the chat: what the user opened there is never taken away. */
  yerBos: boolean;
  onAc: (is: WebIsi) => void;
}

/** Shows what the agent opens on the web once by itself; closed by the user, it stays closed. */
export function useWebAcilisi({ oturum, olaylar, yerBos, onAc }: WebAcilisi): void {
  const is = useMemo(() => olaylar && webIsi(sonTur(olaylar)), [olaylar]);
  const gorulen = useRef(new Set<string>());
  const son = useRef({ yerBos, onAc });
  son.current = { yerBos, onAc };
  useEffect(() => {
    if (!is || oturum === null) {
      return;
    }
    const anahtar = webAnahtari(oturum, is);
    if (gorulen.current.has(anahtar)) {
      return;
    }
    gorulen.current.add(anahtar);
    if (son.current.yerBos && webKendiAcilir()) {
      son.current.onAc(is);
    }
  }, [is, oturum]);
}

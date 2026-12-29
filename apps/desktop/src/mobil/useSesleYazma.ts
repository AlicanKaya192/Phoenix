import { useCallback, useEffect, useRef, useState } from "react";

/** What `Dictation.kt` gives the page; it answers with events. */
interface TelefonDiktesi {
  isThere: () => boolean;
  start: (language: string) => void;
  stop: () => void;
}

declare global {
  interface Window {
    PhoenixDictation?: TelefonDiktesi;
  }
}

interface Haber {
  kind: "listening" | "part" | "text" | "trouble";
  text: string;
}

const HABER = "phoenix-dictation";

export type SesleYazmaSorunu = "not_allowed" | "failed";

export interface SesleYazma {
  /** Absent where the phone cannot turn speech into text. */
  basla?: () => void;
  bitir: () => void;
  dinliyor: boolean;
  /** What is understood so far; it may still change. */
  parca: string;
  sorun: SesleYazmaSorunu | null;
}

/** Turns what the user says into text; `soylendi` gets it once it is whole. */
export function useSesleYazma(dil: string, soylendi: (metin: string) => void): SesleYazma {
  const [yapilir] = useState(() => window.PhoenixDictation?.isThere() ?? false);
  const [dinliyor, setDinliyor] = useState(false);
  const [parca, setParca] = useState("");
  const [sorun, setSorun] = useState<SesleYazmaSorunu | null>(null);
  /** The page may show two boxes, one after the other; only the one that asked is answered. */
  const benim = useRef(false);
  const guncel = useRef(soylendi);
  guncel.current = soylendi;

  useEffect(() => {
    const dinle = (olay: Event) => {
      const { kind, text } = (olay as CustomEvent<Haber>).detail;
      if (!benim.current) {
        return;
      }
      if (kind === "listening") {
        setDinliyor(true);
        return;
      }
      if (kind === "part") {
        setParca(text);
        return;
      }
      benim.current = false;
      setDinliyor(false);
      setParca("");
      if (kind === "trouble") {
        setSorun(text === "not_allowed" ? text : "failed");
      } else if (text.trim() !== "") {
        guncel.current(text.trim());
      }
    };
    window.addEventListener(HABER, dinle);
    return () => {
      window.removeEventListener(HABER, dinle);
      if (benim.current) {
        window.PhoenixDictation?.stop();
      }
    };
  }, []);

  const basla = useCallback(() => {
    benim.current = true;
    setSorun(null);
    window.PhoenixDictation?.start(dil);
  }, [dil]);
  return {
    ...(yapilir && { basla }),
    bitir: () => window.PhoenixDictation?.stop(),
    dinliyor,
    parca,
    sorun,
  };
}

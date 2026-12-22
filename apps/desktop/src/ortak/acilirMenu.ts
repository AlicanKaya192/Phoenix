import { type RefObject, useCallback, useEffect, useRef, useState } from "react";

interface AcilirMenu {
  acik: boolean;
  dugme: RefObject<HTMLButtonElement | null>;
  menu: RefObject<HTMLDivElement | null>;
  degistir: () => void;
  /** Closes it and puts the focus back on its button. */
  kapat: () => void;
}

/** A menu its button opens; Escape, a press outside or the focus leaving it closes it. */
export function useAcilirMenu(ilkAcik = false): AcilirMenu {
  const [acik, setAcik] = useState(ilkAcik);
  const dugme = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);

  const kapat = useCallback(() => {
    setAcik(false);
    dugme.current?.focus();
  }, []);

  useEffect(() => {
    if (!acik) {
      return;
    }
    const disarida = (olay: Event) => {
      const hedef = olay.target as Node;
      if (!menu.current?.contains(hedef) && !dugme.current?.contains(hedef)) {
        setAcik(false);
      }
    };
    const tus = (olay: KeyboardEvent) => {
      if (olay.key === "Escape") {
        kapat();
      }
    };
    document.addEventListener("pointerdown", disarida);
    document.addEventListener("focusin", disarida);
    document.addEventListener("keydown", tus);
    return () => {
      document.removeEventListener("pointerdown", disarida);
      document.removeEventListener("focusin", disarida);
      document.removeEventListener("keydown", tus);
    };
  }, [acik, kapat]);

  return { acik, dugme, menu, degistir: () => setAcik((onceki) => !onceki), kapat };
}

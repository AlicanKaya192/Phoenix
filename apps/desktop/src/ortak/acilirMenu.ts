import {
  type RefObject,
  type KeyboardEvent as TusOlayi,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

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

/** Moves the focus between the open list's entries: the arrows go round, Home and End jump. */
export function oklarlaGez(olay: TusOlayi<HTMLElement>, secici: string): void {
  const ogeler = [...olay.currentTarget.querySelectorAll<HTMLElement>(secici)];
  const sira = ogeler.indexOf(document.activeElement as HTMLElement);
  const hedefler: Record<string, number> = {
    ArrowDown: (sira + 1) % ogeler.length,
    ArrowUp: (sira - 1 + ogeler.length) % ogeler.length,
    Home: 0,
    End: ogeler.length - 1,
  };
  const hedef = hedefler[olay.key];
  if (hedef !== undefined) {
    olay.preventDefault();
    ogeler[hedef]?.focus();
  }
}

import { type PointerEvent, useCallback, useEffect, useRef, useState } from "react";

/** The right half of a window with one pane, or the pane with that identity. */
export type BirakmaYeri = "yan" | number;

export interface Suruklenen {
  oturum: string;
  x: number;
  y: number;
}

interface Surukleme {
  /** The session under way and where it was picked up; `null` when none is. */
  suruklenen: Suruklenen | null;
  /** The place under the pointer that would take it. */
  ustundeki: BirakmaYeri | null;
  /** Called with the press on a session's row. */
  basla: (oturum: string, olay: PointerEvent) => void;
}

/** A press that moves less than this many pixels is a click. */
const ESIK = 6;

function altindakiYer(olay: Event): BirakmaYeri | null {
  const hedef = olay.target instanceof Element ? olay.target.closest("[data-birakma]") : null;
  const yer = hedef?.getAttribute("data-birakma") ?? null;
  return yer === null || yer === "yan" ? yer : Number(yer);
}

/** The click that ends a drag must not open what it ends on. */
function sonrakiTiklamayiYut(): void {
  const yut = (olay: Event) => {
    olay.preventDefault();
    olay.stopPropagation();
  };
  window.addEventListener("click", yut, { capture: true, once: true });
  setTimeout(() => window.removeEventListener("click", yut, { capture: true }));
}

/**
 * Dragging a session from the sidebar.
 *
 * Built on pointer events: on Windows the desktop shell keeps the browser's
 * own drag and drop to itself, for files dropped on the window.
 */
export function useSurukleme(onBirak: (oturum: string, yer: BirakmaYeri) => void): Surukleme {
  const [suruklenen, setSuruklenen] = useState<Suruklenen | null>(null);
  const [ustundeki, setUstundeki] = useState<BirakmaYeri | null>(null);
  const birak = useRef(onBirak);
  const dinleyiciler = useRef<AbortController | null>(null);

  useEffect(() => {
    birak.current = onBirak;
  });
  useEffect(() => () => dinleyiciler.current?.abort(), []);

  const basla = useCallback((oturum: string, basis: PointerEvent) => {
    if (basis.button !== 0 || basis.pointerType === "touch") {
      return;
    }
    dinleyiciler.current?.abort();
    const dinle = new AbortController();
    dinleyiciler.current = dinle;
    const { clientX, clientY } = basis;
    let tasiniyor = false;

    const bitir = () => {
      dinle.abort();
      setSuruklenen(null);
      setUstundeki(null);
    };
    const hareket = (olay: globalThis.PointerEvent) => {
      if (!tasiniyor && Math.hypot(olay.clientX - clientX, olay.clientY - clientY) < ESIK) {
        return;
      }
      if (!tasiniyor) {
        tasiniyor = true;
        setSuruklenen({ oturum, x: olay.clientX, y: olay.clientY });
      }
      setUstundeki(altindakiYer(olay));
    };
    const birakildi = (olay: Event) => {
      bitir();
      if (!tasiniyor) {
        return;
      }
      sonrakiTiklamayiYut();
      const yer = altindakiYer(olay);
      if (yer !== null) {
        birak.current(oturum, yer);
      }
    };
    const vazgec = (olay: KeyboardEvent) => {
      if (olay.key === "Escape" && tasiniyor) {
        olay.stopPropagation();
        bitir();
      }
    };
    const { signal } = dinle;
    window.addEventListener("pointermove", hareket, { signal });
    window.addEventListener("pointerup", birakildi, { signal });
    window.addEventListener("pointercancel", bitir, { signal });
    window.addEventListener("keydown", vazgec, { signal, capture: true });
  }, []);

  return { suruklenen, ustundeki, basla };
}

import { type PointerEvent, useCallback, useEffect, useRef, useState } from "react";

/** What is being dragged and where it was picked up. */
export interface Suruklenen {
  kimlik: string;
  x: number;
  y: number;
}

interface Birakma<Yer extends string | number> {
  /** `null` while nothing is dragged. */
  suruklenen: Suruklenen | null;
  /** The place under the pointer that would take it. */
  ustundeki: Yer | null;
  /** Called with the press on what can be dragged. */
  basla: (kimlik: string, olay: PointerEvent) => void;
}

/** A press that moves less than this many pixels is a click. */
const ESIK = 6;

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
 * Dragging something to a place that `yeriBul` finds under the pointer.
 *
 * Built on pointer events: on Windows the desktop shell keeps the browser's
 * own drag and drop to itself, for files dropped on the window.
 */
export function useBirakma<Yer extends string | number>(
  yeriBul: (olay: globalThis.PointerEvent) => Yer | null,
  onBirak: (kimlik: string, yer: Yer) => void,
): Birakma<Yer> {
  const [suruklenen, setSuruklenen] = useState<Suruklenen | null>(null);
  const [ustundeki, setUstundeki] = useState<Yer | null>(null);
  const islevler = useRef({ yeriBul, onBirak });
  const dinleyiciler = useRef<AbortController | null>(null);

  useEffect(() => {
    islevler.current = { yeriBul, onBirak };
  });
  useEffect(() => () => dinleyiciler.current?.abort(), []);

  const basla = useCallback((kimlik: string, basis: PointerEvent) => {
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
        setSuruklenen({ kimlik, x: olay.clientX, y: olay.clientY });
      }
      setUstundeki(islevler.current.yeriBul(olay));
    };
    const birakildi = (olay: globalThis.PointerEvent) => {
      bitir();
      if (!tasiniyor) {
        return;
      }
      sonrakiTiklamayiYut();
      const yer = islevler.current.yeriBul(olay);
      if (yer !== null) {
        islevler.current.onBirak(kimlik, yer);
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

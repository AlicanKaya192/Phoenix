import { type RefObject, type KeyboardEvent as TusOlayi, useEffect, useRef } from "react";

const ODAKLANAN = "button:enabled, input:enabled, textarea:enabled, a[href], [tabindex='0']";

/**
 * Gives a dialog the focus where `ref` stands and, once it closes, gives it
 * back to what had it before.
 */
export function useIlkOdak<T extends HTMLElement>(): RefObject<T | null> {
  const ref = useRef<T>(null);
  useEffect(() => {
    const onceki = document.activeElement;
    ref.current?.focus();
    return () => {
      if (onceki instanceof HTMLElement && onceki.isConnected) {
        onceki.focus();
      }
    };
  }, []);
  return ref;
}

/** Keeps the Tab key inside the dialog it is pressed in: after the last control comes the first. */
export function odagiIcerideTut(olay: TusOlayi<HTMLElement>): void {
  if (olay.key !== "Tab") {
    return;
  }
  const ogeler = [...olay.currentTarget.querySelectorAll<HTMLElement>(ODAKLANAN)];
  const [ilk, son] = [ogeler[0], ogeler.at(-1)];
  const [kenar, karsi] = olay.shiftKey ? [ilk, son] : [son, ilk];
  if (document.activeElement === kenar) {
    olay.preventDefault();
    karsi?.focus();
  }
}

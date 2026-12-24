import { type RefObject, useCallback, useEffect } from "react";
import type { OnizlemeYeri } from "./kabuk";

/** What the window draws over the rest. The page would stand above it and hide it. */
const USTTEKILER =
  '[role="dialog"], [role="menu"], [role="listbox"], [role="tooltip"], dialog[open]';

function kesisir(a: DOMRect, b: DOMRect): boolean {
  return (
    b.width > 0 &&
    b.height > 0 &&
    a.left < b.right &&
    b.left < a.right &&
    a.top < b.bottom &&
    b.top < a.bottom
  );
}

/** The room of `alan` on the screen; `null` while there is none, or something lies over it. */
export function yeriOlc(alan: HTMLElement): OnizlemeYeri | null {
  const kutu = alan.getBoundingClientRect();
  if (kutu.width < 1 || kutu.height < 1) {
    return null;
  }
  // Behind a dialog nothing of the window is to be used, wherever the dialog stands.
  if (document.querySelector('[aria-modal="true"]')) {
    return null;
  }
  const ortulu = [...document.querySelectorAll(USTTEKILER)].some(
    (ust) => !ust.contains(alan) && kesisir(kutu, ust.getBoundingClientRect()),
  );
  if (ortulu) {
    return null;
  }
  const oran = window.devicePixelRatio;
  const [x, y] = [Math.round(kutu.left * oran), Math.round(kutu.top * oran)];
  return {
    x,
    y,
    width: Math.round(kutu.right * oran) - x,
    height: Math.round(kutu.bottom * oran) - y,
  };
}

/** Tells `yerlestir` whenever the room of `alan` changes. */
export function useYer(
  alan: RefObject<HTMLElement | null>,
  yerlestir: (yer: OnizlemeYeri | null) => void,
): void {
  const olc = useCallback(() => {
    if (alan.current) {
      yerlestir(yeriOlc(alan.current));
    }
  }, [alan, yerlestir]);
  useEffect(() => {
    if (!alan.current) {
      return;
    }
    let bekleyen = 0;
    const sonra = () => {
      cancelAnimationFrame(bekleyen);
      bekleyen = requestAnimationFrame(olc);
    };
    const boyut = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(sonra);
    boyut?.observe(alan.current);
    const degisim = new MutationObserver(sonra);
    degisim.observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["class", "style", "open", "hidden"],
    });
    window.addEventListener("resize", sonra);
    document.addEventListener("transitionend", sonra);
    olc();
    return () => {
      cancelAnimationFrame(bekleyen);
      boyut?.disconnect();
      degisim.disconnect();
      window.removeEventListener("resize", sonra);
      document.removeEventListener("transitionend", sonra);
    };
  }, [alan, olc]);
}

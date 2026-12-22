import { useEffect } from "react";

function yaziAlanindaMi(hedef: EventTarget | null): boolean {
  return (
    hedef instanceof HTMLElement &&
    (hedef.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(hedef.tagName))
  );
}

/** Whether a dialog or a menu covers the card; the user then means that one. */
function ortuluMu(): boolean {
  return document.querySelector("[role=dialog], [role=menu]") !== null;
}

/** Answers a waiting card with the 1, 2, 3 keys; `sec` says whether it has that choice. */
export function useRakamTuslari(acik: boolean, sec: (sira: number) => boolean) {
  useEffect(() => {
    if (!acik) {
      return;
    }
    const tusaBas = (olay: KeyboardEvent) => {
      if (olay.ctrlKey || olay.altKey || olay.metaKey || yaziAlanindaMi(olay.target)) {
        return;
      }
      // A key still held down from the card before must not answer this one.
      if (olay.repeat || ortuluMu()) {
        return;
      }
      if (sec(Number(olay.key) - 1)) {
        olay.preventDefault();
      }
    };
    window.addEventListener("keydown", tusaBas);
    return () => window.removeEventListener("keydown", tusaBas);
  });
}

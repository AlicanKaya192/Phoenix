import { type RefObject, useEffect } from "react";

const YAZI_ALANI = "input, textarea, select, [contenteditable='true']";

/**
 * Keeps the number keys to the focused pane.
 *
 * Every waiting permission card listens for them on the window. With one card
 * per pane a single key would answer all of them, so here the key never gets
 * that far: it presses the button of the newest waiting card inside the
 * focused pane, or nothing. `acik` is off while a dialog covers the panes.
 */
export function useRakamTuslari(izgara: RefObject<HTMLElement | null>, acik: boolean): void {
  useEffect(() => {
    const tus = (olay: KeyboardEvent) => {
      const hedef = olay.target instanceof Element ? olay.target : null;
      const degistirici = olay.ctrlKey || olay.altKey || olay.metaKey;
      if (degistirici || !/^[1-9]$/.test(olay.key) || hedef?.closest(YAZI_ALANI)) {
        return;
      }
      olay.stopPropagation();
      // A key held down must not run on into the next request, nor one meant for an open menu.
      // The command palette opens over the panes without their knowing.
      const ortulu = document.querySelector("[aria-modal=true]") !== null;
      if (!acik || ortulu || olay.repeat || hedef?.closest("[role=dialog], [role=menu]")) {
        return;
      }
      const dugme = bekleyenSecenekler(izgara.current)[Number(olay.key) - 1];
      if (dugme) {
        olay.preventDefault();
        dugme.click();
      }
    };
    window.addEventListener("keydown", tus, { capture: true });
    return () => window.removeEventListener("keydown", tus, { capture: true });
  }, [izgara, acik]);
}

/** The choices of the newest card in the focused pane that can still be answered. */
function bekleyenSecenekler(izgara: HTMLElement | null): HTMLButtonElement[] {
  const odaktaki = izgara?.querySelector("[data-odakta]");
  const kartlar = [...(odaktaki?.querySelectorAll("fieldset.perm") ?? [])];
  const kart = kartlar.filter((aday) => aday.querySelector(".opt:enabled")).at(-1);
  return [...(kart?.querySelectorAll<HTMLButtonElement>(".opt") ?? [])];
}

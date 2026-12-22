import { type RefObject, useEffect } from "react";

type Tus = Pick<KeyboardEvent, "key" | "code" | "ctrlKey" | "metaKey" | "altKey" | "shiftKey">;

/** AltGr counts as Ctrl and Alt together, and writes characters on many keyboards. */
function yalnizCtrl(olay: Tus): boolean {
  return (olay.ctrlKey || olay.metaKey) && !olay.altKey && !olay.shiftKey;
}

export function bolmeyiKapatMi(olay: Tus): boolean {
  return yalnizCtrl(olay) && olay.key.toLowerCase() === "w";
}

/** The number a digit key means; on some layouts the digits need Shift, so its place counts too. */
function rakam(olay: Tus): number | null {
  const yazi = /^[1-9]$/.test(olay.key) ? olay.key : (/^Digit([1-9])$/.exec(olay.code)?.[1] ?? "");
  return yazi === "" ? null : Number(yazi);
}

/** The pane Ctrl and a digit ask for; `null` for any other key. */
export function istenenBolme(olay: Tus): number | null {
  return yalnizCtrl(olay) ? rakam(olay) : null;
}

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
      if (!acik || olay.repeat || hedef?.closest("[role=dialog], [role=menu]")) {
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

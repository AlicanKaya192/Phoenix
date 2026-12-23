import { type PointerEvent, useMemo } from "react";
import { useBirakma } from "../ortak/useBirakma";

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

function altindakiYer(olay: Event): BirakmaYeri | null {
  const hedef = olay.target instanceof Element ? olay.target.closest("[data-birakma]") : null;
  const yer = hedef?.getAttribute("data-birakma") ?? null;
  return yer === null || yer === "yan" ? yer : Number(yer);
}

/** Dragging a session from the sidebar to a pane. */
export function useSurukleme(onBirak: (oturum: string, yer: BirakmaYeri) => void): Surukleme {
  const { suruklenen, ...gerisi } = useBirakma(altindakiYer, onBirak);
  return {
    ...gerisi,
    suruklenen: useMemo(
      () => suruklenen && { oturum: suruklenen.kimlik, x: suruklenen.x, y: suruklenen.y },
      [suruklenen],
    ),
  };
}

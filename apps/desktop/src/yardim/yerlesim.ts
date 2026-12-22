/** The gap between the button and the balloon, where the arrow stands. */
const BOSLUK = 9;
/** How far the balloon starts before the button, so its arrow points at it. */
const KAYMA = 12;
/** Kept free along the window's edges. */
const KENAR = 8;

interface Boyut {
  width: number;
  height: number;
}

export interface Yer {
  left: number;
  top: number;
  /** Opens above the button instead of below it. */
  yukari: boolean;
  /** Ends at the button instead of starting there. */
  sola: boolean;
}

/** Below the button and to its right, unless the balloon would leave the window there. */
export function balonYeri(
  dugme: Pick<DOMRect, "left" | "right" | "top" | "bottom">,
  balon: Boyut,
  pencere: Boyut,
  /** The title bar's height; the balloon does not cover it. */
  ustSinir: number,
): Yer {
  const altta = dugme.bottom + BOSLUK;
  const ustte = dugme.top - BOSLUK - balon.height;
  const yukari = altta + balon.height > pencere.height - KENAR && ustte >= ustSinir;
  const sagda = dugme.left - KAYMA;
  const sola = sagda + balon.width > pencere.width - KENAR;
  return {
    left: sola ? Math.max(KENAR, dugme.right + KAYMA - balon.width) : sagda,
    top: yukari ? ustte : altta,
    yukari,
    sola,
  };
}

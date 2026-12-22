import { type RefObject, useLayoutEffect } from "react";

/** Does what leaves the screen: at once, or after the user said what becomes of the changes. */
export type Cikis = (is: () => void) => void;
/** Where a screen with text that is not saved leaves its way out; empty while there is none. */
export type CikisYeri = RefObject<Cikis | null>;

/** Makes whatever leaves the screen go through `koru` while the component is there. */
export function useCikis(yer: CikisYeri | undefined, koru: Cikis): void {
  useLayoutEffect(() => {
    if (yer) {
      yer.current = koru;
      return () => {
        yer.current = null;
      };
    }
  });
}

/** Through the screen's way out, where there is one. */
export function cikarken(yer: CikisYeri, is: () => void): void {
  if (yer.current) {
    yer.current(is);
  } else {
    is();
  }
}

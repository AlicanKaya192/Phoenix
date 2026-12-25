import { act } from "@testing-library/react";

/** The test page draws nothing, so it is told where the selected words would stand. */
export function kutuyuKoy(kutu: { left: number; top: number; bottom: number }): void {
  Range.prototype.getBoundingClientRect = () => kutu as DOMRect;
}

/** Selects the first place in the page where the words stand, as the user would. */
export function sec(yazi: string): void {
  const gezgin = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (gezgin.nextNode()) {
    const dugum = gezgin.currentNode as Text;
    const yer = dugum.data.indexOf(yazi);
    if (yer >= 0) {
      act(() => {
        document.getSelection()?.setBaseAndExtent(dugum, yer, dugum, yer + yazi.length);
        document.dispatchEvent(new Event("selectionchange"));
      });
      return;
    }
  }
  throw new Error(`no such text: ${yazi}`);
}

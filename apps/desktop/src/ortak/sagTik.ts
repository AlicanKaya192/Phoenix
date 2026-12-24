/**
 * The browser's own menu ("Back", "Save as") says nothing about Phoenix. It stays only where text is
 * written or chosen, for copying and pasting.
 */
export function tarayiciMenusunuKapat(olay: MouseEvent): void {
  const hedef = olay.target;
  const yazilir =
    hedef instanceof HTMLElement &&
    (hedef.closest("input, textarea") !== null || hedef.isContentEditable);
  const secili = window.getSelection()?.toString() ?? "";
  if (!yazilir && secili === "") {
    olay.preventDefault();
  }
}

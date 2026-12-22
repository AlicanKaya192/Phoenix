const ONDEKI_PENCERE = "[aria-modal='true'], dialog[open]";

/** Whether something stands in front of the window and has the keyboard for itself. */
export function ondePencereVarMi(): boolean {
  return document.querySelector(ONDEKI_PENCERE) !== null;
}

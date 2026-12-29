const KAYIT_ANAHTARI = "phoenix.rehber";
const GORULDU = "goruldu";

/** Whether the user has closed the introduction once. */
export function rehberGoruldu(depo: Pick<Storage, "getItem"> = localStorage): boolean {
  try {
    return depo.getItem(KAYIT_ANAHTARI) === GORULDU;
  } catch {
    // Without storage it would come back with every start.
    return true;
  }
}

export function rehberGorulduSay(depo: Pick<Storage, "setItem"> = localStorage): void {
  try {
    depo.setItem(KAYIT_ANAHTARI, GORULDU);
  } catch {
    // See above: it is not shown there by itself.
  }
}

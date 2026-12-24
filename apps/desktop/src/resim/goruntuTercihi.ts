const RESIM_ANAHTARI = "phoenix.ekranGoruntusu";
const ACIK = "acik";

/** Whether the composer offers screenshots. Off until the user turns it on. */
export function resimAcikMi(depo: Pick<Storage, "getItem"> = localStorage): boolean {
  try {
    return depo.getItem(RESIM_ANAHTARI) === ACIK;
  } catch {
    // Storage can be turned off.
    return false;
  }
}

export function resmiAc(acik: boolean, depo: Pick<Storage, "setItem"> = localStorage): void {
  try {
    depo.setItem(RESIM_ANAHTARI, acik ? ACIK : "kapali");
  } catch {
    // Without storage it stays off.
  }
}

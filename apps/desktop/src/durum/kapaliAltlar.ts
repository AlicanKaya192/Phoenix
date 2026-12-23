const KAYIT_ANAHTARI = "phoenix.kapaliAltSohbetler";

/** The sessions whose sub-chats the user has folded away. */
export function kapaliAltlar(depo: Pick<Storage, "getItem"> = localStorage): ReadonlySet<string> {
  try {
    const kayit: unknown = JSON.parse(depo.getItem(KAYIT_ANAHTARI) ?? "[]");
    return new Set(Array.isArray(kayit) ? kayit.filter((biri) => typeof biri === "string") : []);
  } catch {
    // Unreadable, or storage is turned off: everything is open.
    return new Set();
  }
}

export function kapaliAltlariKaydet(
  kapali: ReadonlySet<string>,
  depo: Pick<Storage, "setItem"> = localStorage,
): void {
  try {
    depo.setItem(KAYIT_ANAHTARI, JSON.stringify([...kapali]));
  } catch {
    // Without storage it lasts until the window closes.
  }
}

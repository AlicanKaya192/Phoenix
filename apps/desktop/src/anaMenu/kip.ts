/** What the sidebar shows: the chats without a project, or everything there is to code with. */
export type AnaKip = "sohbet" | "kod";

const KAYIT_ANAHTARI = "phoenix.anaKip";

export function kayitliKip(depo: Pick<Storage, "getItem"> = localStorage): AnaKip {
  try {
    return depo.getItem(KAYIT_ANAHTARI) === "sohbet" ? "sohbet" : "kod";
  } catch {
    // Storage can be turned off.
    return "kod";
  }
}

export function kipiKaydet(kip: AnaKip, depo: Pick<Storage, "setItem"> = localStorage): void {
  try {
    depo.setItem(KAYIT_ANAHTARI, kip);
  } catch {
    // Without storage it lasts until the window closes.
  }
}

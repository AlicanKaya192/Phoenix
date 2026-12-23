/** Whether a new chat gets a note in the vault: asked each time, or answered once for all. */
export type KayitTercihi = "sor" | "hep" | "hic";

const KAYIT_ANAHTARI = "phoenix.kayitTercihi";
const HEPSI: readonly string[] = ["sor", "hep", "hic"] satisfies KayitTercihi[];

export function kayitliTercih(depo: Pick<Storage, "getItem"> = localStorage): KayitTercihi {
  try {
    const kayit = depo.getItem(KAYIT_ANAHTARI);
    return kayit !== null && HEPSI.includes(kayit) ? (kayit as KayitTercihi) : "sor";
  } catch {
    // Storage can be turned off.
    return "sor";
  }
}

export function tercihiKaydet(
  tercih: KayitTercihi,
  depo: Pick<Storage, "setItem"> = localStorage,
): void {
  try {
    depo.setItem(KAYIT_ANAHTARI, tercih);
  } catch {
    // Without storage the choice lasts until the window closes.
  }
}

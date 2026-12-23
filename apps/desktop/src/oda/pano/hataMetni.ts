import { BaglantiKoptu, IstekHatasi } from "../../protokol/istemci";
import type { PanoMetinleri } from "./metinler/tr";

/** What the user reads when the core refused or did not answer; any other error is a fault of ours. */
export function hataMetni(hata: unknown, m: PanoMetinleri): string {
  if (hata instanceof IstekHatasi) {
    switch (hata.kod) {
      case "agent_not_ready":
        return m.hatalar.ajanHazirDegil;
      case "permission_not_enforceable":
        return m.hatalar.izinUygulanamaz;
      case "locked_by_policy":
        return m.hatalar.politika;
      default:
        return m.hatalar.genel;
    }
  }
  if (hata instanceof BaglantiKoptu) {
    return m.hatalar.genel;
  }
  throw hata;
}

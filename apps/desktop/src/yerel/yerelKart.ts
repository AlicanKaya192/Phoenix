import { izinsizKart, type Kart } from "../baglanti/BaglantiKartlari";
import type { BaglantiMetinleri } from "../baglanti/metinler/tr";
import { AVATAR_HARFI, AVATAR_RENGI } from "../ortak/ajanlar";
import type { PolitikaMetinleri } from "../politika/metinler/tr";
import type { LocalModels } from "../protokol/uretilen/LocalModels";
import type { SohbetMetinleri } from "../sohbet/metinler/tr";
import type { YerelMetinleri } from "./metinler/tr";
import { acikModeller } from "./modeller";

interface KartMetinleri {
  yerel: YerelMetinleri;
  sohbet: SohbetMetinleri;
  baglanti: BaglantiMetinleri;
  politika: PolitikaMetinleri;
}

interface KartEylemleri {
  /** Turns the search on, which is what the card's text says the button does. */
  onAra: () => void;
  onTara: () => void;
  /** Leads to where a found model is switched on. */
  onModelSec: () => void;
  onBasla: () => void;
}

/** Where the card says the models would be; nothing else is ever looked at. */
const ADRES = "127.0.0.1";

/** The local models' card beside the agents' (v6a.py `K_YEREL`). */
export function yerelKart(
  yerel: LocalModels,
  { yerel: m, sohbet, baglanti, politika }: KartMetinleri,
  { onAra, onTara, onModelSec, onBasla }: KartEylemleri,
): Kart {
  const ortak = {
    harf: AVATAR_HARFI.local,
    renk: AVATAR_RENGI.local,
    ad: m.urun,
    surum: ADRES,
  };
  const [ilkAcik] = acikModeller(yerel);
  if (yerel.locked_by_policy) {
    return { ...ortak, ...izinsizKart(politika) };
  }
  if (!yerel.find) {
    return {
      ...ortak,
      hal: "kapali",
      durumMetni: m.kapaliDurum,
      metin: m.kapaliAciklama,
      dugme: { metin: m.ara, simge: "search", onClick: onAra },
    };
  }
  if (ilkAcik) {
    return {
      ...ortak,
      surum: ilkAcik.name,
      hal: "hazir",
      durumMetni: baglanti.hazir,
      metin: m.hazirMetni,
      dugme: { metin: m.basla, simge: "arrow", birincil: true, onClick: onBasla },
    };
  }
  if (yerel.models.length > 0) {
    return {
      ...ortak,
      hal: "yeni",
      durumMetni: m.bulundu(yerel.models.length),
      metin: m.acikYokAciklama(yerel.models.length),
      dugme: { metin: m.modelSec, birincil: true, onClick: onModelSec },
    };
  }
  return {
    ...ortak,
    hal: "bulunamadi",
    durumMetni: sohbet.bulunamadi,
    metin: m.kartBulunamadi,
    dugme: { metin: sohbet.yenidenTara, simge: "yenile", onClick: onTara },
  };
}

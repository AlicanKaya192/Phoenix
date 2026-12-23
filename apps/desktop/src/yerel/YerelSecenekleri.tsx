import { useContext } from "react";
import { useSecimMetinleri } from "../ajanSecimi/metinler";
import { useAyarMetinleri } from "../ayarlar/metinler";
import { DilBaglami } from "../dil/dil";
import { IkincilDugme } from "../ortak/Dugme";
import { Simge } from "../ortak/Simge";
import { usePolitikaMetinleri } from "../politika/metinler";
import type { PolitikaMetinleri } from "../politika/metinler/tr";
import type { LocalModel } from "../protokol/uretilen/LocalModel";
import type { LocalModels } from "../protokol/uretilen/LocalModels";
import { useSohbetMetinleri } from "../sohbet/metinler";
import { useYerelMetinleri } from "./metinler";
import type { YerelMetinleri } from "./metinler/tr";
import { acikModeller, boyutMetni, SUNUCU_ADLARI, sunucuAdlari, sunucuyaGore } from "./modeller";
import "./yerel.css";

/** Why there is no model to pick; `null` when there is one. */
function eksik(yerel: LocalModels): "izinsiz" | "kapali" | "bulunamadi" | "acikYok" | null {
  if (yerel.locked_by_policy) {
    return "izinsiz";
  }
  if (!yerel.find) {
    return "kapali";
  }
  if (yerel.models.length === 0) {
    return "bulunamadi";
  }
  return acikModeller(yerel).length === 0 ? "acikYok" : null;
}

function kisaDurum(yerel: LocalModels, m: YerelMetinleri, politika: PolitikaMetinleri): string {
  const neden = eksik(yerel);
  if (neden) {
    return {
      izinsiz: politika.ajanDurumu,
      kapali: m.kapaliKisa,
      bulunamadi: m.bulunamadiKisa,
      acikYok: m.acikYokKisa,
    }[neden];
  }
  const acik = acikModeller(yerel);
  return m.modelVeSunucu(acik.length, sunucuAdlari(acik));
}

interface YerelDurumu {
  modelVar: boolean;
  /** Beside the agent's name. */
  kisa: string;
  /** Below the list of the models. */
  bilgi: string;
}

/** What the menu says of the models on this computer. */
export function useYerelDurumu(yerel: LocalModels | null, araniyor: boolean): YerelDurumu {
  const m = useYerelMetinleri();
  const secim = useSecimMetinleri();
  const politika = usePolitikaMetinleri();
  if (!yerel) {
    return { modelVar: false, kisa: "", bilgi: "" };
  }
  const modelVar = eksik(yerel) === null;
  const kisa = kisaDurum(yerel, m, politika);
  const dururken = modelVar ? secim.model(acikModeller(yerel).length) : kisa;
  return { modelVar, kisa, bilgi: araniyor ? m.araniyor : dururken };
}

interface YerelPaneliProps {
  yerel: LocalModels;
  araniyor: boolean;
  /** The id of the chosen model, when a local one is chosen. */
  secili: string | null;
  onSec: (model: LocalModel) => void;
  /** Turns the search on. */
  onAra: () => void;
  onTara: () => void;
  onHesaplar: () => void;
}

/** The menu's list while the local models are looked at. */
export function YerelPaneli({
  yerel,
  araniyor,
  secili,
  onSec,
  onAra,
  onTara,
  onHesaplar,
}: YerelPaneliProps) {
  const m = useYerelMetinleri();
  const a = useAyarMetinleri();
  const s = useSohbetMetinleri();
  const politika = usePolitikaMetinleri();
  const dil = useContext(DilBaglami);
  const neden = eksik(yerel);
  const acik = acikModeller(yerel);
  const paneller = {
    // Nothing here can change it.
    izinsiz: {
      baslik: politika.ajanBaslik(m.urun),
      aciklama: politika.ajanAciklama,
      dugme: null,
    },
    kapali: {
      baslik: m.kapali,
      aciklama: m.kapaliAciklama,
      dugme: { metin: m.ara, simge: "search", onClick: onAra },
    },
    bulunamadi: {
      baslik: m.bulunamadi,
      aciklama: m.bulunamadiAciklama,
      dugme: { metin: s.yenidenTara, simge: "yenile", onClick: onTara },
    },
    acikYok: {
      baslik: m.acikYok,
      aciklama: m.acikYokAciklama(yerel.models.length),
      dugme: { metin: a.sayfalar.hesaplar, simge: "key", onClick: onHesaplar },
    },
  } as const;
  const panel = neden && paneller[neden];
  if (panel) {
    return (
      <div className="sec-panel" data-sira="0" data-yon="dikey">
        <b>
          <Simge ad="cpu" boyut={16} renk="var(--muted)" />
          {panel.baslik}
        </b>
        <p>{panel.aciklama}</p>
        {panel.dugme && (
          <IkincilDugme cesit="birincil" simge={panel.dugme.simge} onClick={panel.dugme.onClick}>
            {panel.dugme.metin}
          </IkincilDugme>
        )}
      </div>
    );
  }
  return (
    <fieldset
      className="sec-modeller"
      aria-label={m.urun}
      aria-busy={araniyor}
      data-sira="0"
      data-yon="dikey"
    >
      {sunucuyaGore(acik).map(({ sunucu, adres, modeller }) => (
        <div key={sunucu} className="yer-sunucu">
          <div className="yer-grup">
            <span>{SUNUCU_ADLARI[sunucu]}</span>
            <span className="mono">{adres}</span>
          </div>
          {modeller.map((model) => (
            <button
              key={model.id}
              type="button"
              className={model.id === secili ? "sec-model yer-model on" : "sec-model yer-model"}
              aria-pressed={model.id === secili}
              title={model.name}
              onClick={() => onSec(model)}
            >
              <b className="mono">{model.name}</b>
              <span className="sec-aciklama">{ayrinti(model)}</span>
              {model.size_bytes !== null && (
                <span className="yer-boyut">{boyutMetni(model.size_bytes, dil)}</span>
              )}
              {model.id === secili && (
                <Simge ad="check" boyut={14} kalinlik={2.4} renk="var(--accent)" />
              )}
            </button>
          ))}
        </div>
      ))}
    </fieldset>
  );
}

/** "30.5B · Q4_K_M", as far as the server told. */
function ayrinti(model: LocalModel): string {
  return [model.parameters, model.quantization].filter(Boolean).join(" · ");
}

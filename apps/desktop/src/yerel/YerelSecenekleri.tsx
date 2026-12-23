import { useContext } from "react";
import { useSecimMetinleri } from "../ajanSecimi/metinler";
import { useAyarMetinleri } from "../ayarlar/metinler";
import { DilBaglami } from "../dil/dil";
import { AjanAvatari } from "../ortak/Avatar";
import { IkincilDugme, SimgeDugmesi } from "../ortak/Dugme";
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

interface YerelSatiriProps {
  yerel: LocalModels;
  bakilan: boolean;
  secili: boolean;
  onBas: () => void;
}

/** The menu's row for the models on this computer, below the agents (v6b.py `sol_sutun`). */
export function YerelSatiri({ yerel, bakilan, secili, onBas }: YerelSatiriProps) {
  const m = useYerelMetinleri();
  const politika = usePolitikaMetinleri();
  const neden = eksik(yerel);
  return (
    <>
      <div className="sec-etiket sec-ara" aria-hidden="true">
        {m.burada}
      </div>
      <button
        type="button"
        className={`sec-ajan${neden === "izinsiz" ? " sec-not_allowed" : ""}${bakilan ? " on" : ""}`}
        aria-pressed={secili}
        onClick={onBas}
      >
        <AjanAvatari tur="local" boyut={26} halka={bakilan ? "var(--raised)" : "var(--side)"} />
        <span className="sec-ad">
          <b>{m.urun}</b>
          <span className="sec-durum">
            {neden === null ? (
              <Simge ad="check" boyut={11} kalinlik={2.6} renk="var(--ok)" />
            ) : neden === "izinsiz" ? (
              <Simge ad="lock" boyut={12} kalinlik={2} />
            ) : (
              <i className="sec-kul" />
            )}
            <span className="yer-durum">{kisaDurum(yerel, m, politika)}</span>
          </span>
        </span>
        {secili && <Simge ad="check" boyut={15} kalinlik={2.4} renk="var(--accent)" />}
      </button>
    </>
  );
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

/** The menu's right side while the local models are looked at (v6b.py `menu_yerel`). */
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
  const secim = useSecimMetinleri();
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
  return (
    <div className="sec-sag">
      <div className="sec-bas">
        <b>{m.urun}</b>
        <span className="sec-bilgi">
          {araniyor ? m.araniyor : panel ? kisaDurum(yerel, m, politika) : secim.model(acik.length)}
        </span>
        <span className="sp" />
        {!panel && (
          <SimgeDugmesi simge="yenile" boyut={15} etiket={s.yenidenTara} onClick={onTara} />
        )}
      </div>
      {panel ? (
        <div className="sec-panel">
          <span className="sec-simge">
            <Simge ad="cpu" boyut={18} renk="var(--muted)" />
          </span>
          <b>{panel.baslik}</b>
          <p>{panel.aciklama}</p>
          {panel.dugme && (
            <IkincilDugme cesit="birincil" simge={panel.dugme.simge} onClick={panel.dugme.onClick}>
              {panel.dugme.metin}
            </IkincilDugme>
          )}
        </div>
      ) : (
        <fieldset className="sec-modeller" aria-label={m.urun} aria-busy={araniyor}>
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
                  <i className="sec-nokta" />
                  <span className="sec-ad">
                    <b className="mono">{model.name}</b>
                    <Ayrinti model={model} />
                  </span>
                  {model.size_bytes !== null && (
                    <span className="yer-boyut">{boyutMetni(model.size_bytes, dil)}</span>
                  )}
                </button>
              ))}
            </div>
          ))}
        </fieldset>
      )}
    </div>
  );
}

/** "30.5B · Q4_K_M", as far as the server told. */
function Ayrinti({ model }: { model: LocalModel }) {
  const metin = [model.parameters, model.quantization].filter(Boolean).join(" · ");
  return metin ? <span className="sec-aciklama">{metin}</span> : null;
}

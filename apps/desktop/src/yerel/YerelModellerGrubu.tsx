import { useContext } from "react";
import { useAyarMetinleri } from "../ayarlar/metinler";
import { Anahtar, Grup, Satir } from "../ayarlar/parcalar";
import { DilBaglami } from "../dil/dil";
import { AjanLogosu } from "../ortak/AjanLogosu";
import { useKilitler } from "../politika/kilitler";
import type { LocalModels } from "../protokol/uretilen/LocalModels";
import { useSohbetMetinleri } from "../sohbet/metinler";
import { useYerelMetinleri } from "./metinler";
import { boyutMetni, SUNUCU_ADLARI } from "./modeller";
import "./yerel.css";

interface YerelModellerGrubuProps {
  yerel: LocalModels;
  araniyor?: boolean;
  /** While a change is being saved, the switches wait. */
  bekliyor?: boolean;
  onArama?: (acik: boolean) => void;
  onModel?: (kimlik: string, acik: boolean) => void;
  onTara?: () => void;
}

/** The accounts page's local models (v6a.py `hesap_govde`): the search and a switch for each. */
export function YerelModellerGrubu({
  yerel,
  araniyor = false,
  bekliyor,
  onArama,
  onModel,
  onTara,
}: YerelModellerGrubuProps) {
  const m = useAyarMetinleri();
  const s = useSohbetMetinleri();
  const y = useYerelMetinleri();
  const dil = useContext(DilBaglami);
  const { yerel: kilit } = useKilitler();
  return (
    <Grup
      baslik={m.yerelModeller}
      ek={
        yerel.find && (
          <>
            <span className="sp" />
            <button type="button" className="lnk" onClick={onTara}>
              {s.yenidenTara}
            </button>
          </>
        )
      }
    >
      <Satir ad={m.otomatikBul} aciklama={m.otomatikBulAciklama} kilit={kilit}>
        <Anahtar
          acik={yerel.find}
          etiket={m.otomatikBul}
          bekliyor={bekliyor}
          onDegistir={onArama}
        />
      </Satir>
      {yerel.models.map((model) => (
        <div className="acc" key={model.id}>
          <AjanLogosu tur="local" boyut={34} halka="var(--surface)" />
          <div className="pcol">
            <b className="mono" title={model.name}>
              {model.name}
            </b>
            <span>{`${SUNUCU_ADLARI[model.server]} · ${model.address}`}</span>
          </div>
          <span className="sp" />
          {model.size_bytes !== null && (
            <span className="hes-yok">{boyutMetni(model.size_bytes, dil)}</span>
          )}
          <Anahtar
            acik={model.enabled}
            etiket={model.name}
            bekliyor={bekliyor}
            onDegistir={(acik) => onModel?.(model.id, acik)}
          />
        </div>
      ))}
      {yerel.find && yerel.models.length === 0 && (
        <p className="yer-yok" role="status">
          {araniyor ? y.araniyor : y.bulunamadiAciklama}
        </p>
      )}
    </Grup>
  );
}

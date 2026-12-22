import type { ReactNode } from "react";
import { IkincilDugme } from "../../ortak/Dugme";
import { Simge } from "../../ortak/Simge";
import { Grup } from "../parcalar";
import { useGuvenlikMetinleri } from "./metinler";
import "./guvenlik.css";

interface TanilamaPaketiProps {
  onOlustur?: () => void;
  bekliyor?: boolean;
  /** The last package was written where the user put it. */
  kaydedildi?: boolean;
  /** Why the last package was not saved. */
  hata?: ReactNode;
}

/** The file for a bug report, saved where the user says and sent nowhere (v6b.py `tanilama`). */
export function TanilamaPaketi({
  onOlustur,
  bekliyor = false,
  kaydedildi = false,
  hata,
}: TanilamaPaketiProps) {
  const m = useGuvenlikMetinleri();
  return (
    <>
      {hata}
      <Grup baslik={m.tanilamaPaketi}>
        <div className="srow2">
          <div className="lbl">
            <span>{m.tanilamaAciklama}</span>
            <span role="status">{kaydedildi && m.paketKaydedildi}</span>
          </div>
          <div className="ctl">
            <IkincilDugme
              simge="file"
              simgeBoyutu={14}
              cesit="birincil"
              devreDisi={bekliyor}
              onClick={onOlustur}
            >
              {m.paketiOlustur}
            </IkincilDugme>
          </div>
        </div>
        <ul className="gd-liste" aria-label={m.tanilamaPaketi}>
          <li className="gd-madde">
            <Simge ad="check" boyut={15} kalinlik={2} />
            <span>{m.sonBirSaat}</span>
          </li>
          <li className="gd-madde">
            <Simge ad="check" boyut={15} kalinlik={2} />
            <span>{m.surumVeAyarlar}</span>
          </li>
          <li className="gd-madde gd-yok">
            <Simge ad="x" boyut={15} kalinlik={2} />
            <span>{m.paketteYok}</span>
          </li>
        </ul>
      </Grup>
    </>
  );
}

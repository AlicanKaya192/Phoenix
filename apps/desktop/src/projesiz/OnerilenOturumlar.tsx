import { useZamanYazisi } from "../devir/baglam";
import { AjanLogosu } from "../ortak/AjanLogosu";
import type { AjanTuru } from "../ortak/ajanlar";
import { IkincilDugme } from "../ortak/Dugme";
import { Simge } from "../ortak/Simge";
import type { SuggestionReason } from "../protokol/uretilen/SuggestionReason";
import { useProjesizMetinleri } from "./metinler";
import "../sohbet/sohbet.css";
import "./projesiz.css";

export interface Oneri {
  kimlik: string;
  baslik: string;
  ajan: AjanTuru;
  neden: SuggestionReason;
  sonMs: number;
}

interface OnerilenOturumlarProps {
  oneriler: readonly Oneri[];
  onSurdur: (kimlik: string) => void;
  simdi: Date;
}

/** Sessions of this computer that were left in the middle; nothing without any. */
export function OnerilenOturumlar({ oneriler, onSurdur, simdi }: OnerilenOturumlarProps) {
  const m = useProjesizMetinleri();
  const zaman = useZamanYazisi(simdi);
  if (oneriler.length === 0) {
    return null;
  }
  return (
    <section className="sgrp prj-oneri" aria-label={m.onerilenler}>
      <h3>
        {m.onerilenler}
        <span className="sp" />
        <span className="prj-kaynak">{m.yerelGecmis}</span>
      </h3>
      <div className="sgbox">
        {oneriler.map((oneri) => (
          <div className="acc" key={oneri.kimlik}>
            <AjanLogosu tur={oneri.ajan} boyut={30} halka="var(--surface)" />
            <div className="pcol">
              <b className="prj-baslik">{oneri.baslik}</b>
              <span>{m.neden[oneri.neden]}</span>
            </div>
            <span className="sp" />
            <span className="faint prj-zaman">{zaman(new Date(oneri.sonMs))}</span>
            <IkincilDugme etiket={m.surdurAdi(oneri.baslik)} onClick={() => onSurdur(oneri.kimlik)}>
              {m.surdur}
            </IkincilDugme>
          </div>
        ))}
      </div>
      <span className="help prj-yerel">
        <Simge ad="lock" boyut={13} />
        {m.yalnizYerel}
      </span>
    </section>
  );
}

import { type ReactNode, useEffect, useId, useRef } from "react";
import { SimgeDugmesi } from "../ortak/Dugme";
import { odagiIcerideTut } from "../ortak/pencereOdagi";
import { Simge, type SimgeAdi } from "../ortak/Simge";
import { useRutinMetinleri } from "./metinler";
import "../oda/dosyalar/dosyalar.css";

interface RutinPenceresiProps {
  simge: SimgeAdi;
  baslik: string;
  onKapat: () => void;
  /** The button beside the one that closes. */
  onayDugmesi: ReactNode;
  children: ReactNode;
}

/** The page's dialogs (v5a.py `pencere`). What closes it has the focus first. */
export function RutinPenceresi({
  simge,
  baslik,
  onKapat,
  onayDugmesi,
  children,
}: RutinPenceresiProps) {
  const m = useRutinMetinleri();
  const kimlik = useId();
  const vazgec = useRef<HTMLButtonElement>(null);
  useEffect(() => vazgec.current?.focus(), []);
  return (
    <div className="dos-perde">
      <div
        className="dos-pencere rtn-pencere"
        role="dialog"
        aria-modal="true"
        data-odak="icinde"
        aria-labelledby={kimlik}
        onKeyDown={(olay) => {
          odagiIcerideTut(olay);
          if (olay.key === "Escape") {
            onKapat();
          }
        }}
      >
        <div className="dos-pbas">
          <Simge ad={simge} boyut={16} />
          <h2 id={kimlik}>{baslik}</h2>
          <span className="sp" />
          <SimgeDugmesi simge="x" etiket={m.kapat} onClick={onKapat} />
        </div>
        {children}
        <div className="dos-dugmeler">
          <button ref={vazgec} type="button" className="btn2" onClick={onKapat}>
            {m.vazgec}
          </button>
          {onayDugmesi}
        </div>
      </div>
    </div>
  );
}

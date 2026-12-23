import { type ReactNode, type Ref, useId } from "react";
import { SimgeDugmesi } from "../../ortak/Dugme";
import { odagiIcerideTut } from "../../ortak/pencereOdagi";
import { Simge, type SimgeAdi } from "../../ortak/Simge";
import { usePanoMetinleri } from "./metinler";
import "../dosyalar/dosyalar.css";

interface PanoPenceresiProps {
  simge: SimgeAdi;
  baslik: string;
  /** Why the last attempt did nothing. */
  sorun: string | null;
  /** What becomes of the request under way is still to be told, so it cannot be closed. */
  suruyor: boolean;
  onKapat: () => void;
  iptalRef?: Ref<HTMLButtonElement>;
  /** The button beside the one that closes. */
  onayDugmesi: ReactNode;
  children: ReactNode;
}

/** The board's dialogs (v5b.py `pencere`), drawn like the one that removes a worktree. */
export function PanoPenceresi({
  simge,
  baslik,
  sorun,
  suruyor,
  onKapat,
  iptalRef,
  onayDugmesi,
  children,
}: PanoPenceresiProps) {
  const m = usePanoMetinleri();
  const kimlik = useId();
  const kapat = () => {
    if (!suruyor) {
      onKapat();
    }
  };
  return (
    <div className="dos-perde">
      <div
        className="dos-pencere pan-pencere"
        role="dialog"
        aria-modal="true"
        data-odak="icinde"
        aria-labelledby={kimlik}
        onKeyDown={(olay) => {
          odagiIcerideTut(olay);
          if (olay.key === "Escape") {
            kapat();
          }
        }}
      >
        <div className="dos-pbas">
          <Simge ad={simge} boyut={16} />
          <h2 id={kimlik}>{baslik}</h2>
          <span className="sp" />
          <SimgeDugmesi simge="x" etiket={m.kapat} onClick={kapat} />
        </div>
        {children}
        {sorun && (
          <p className="dos-engel" role="alert">
            {sorun}
          </p>
        )}
        <div className="dos-dugmeler">
          <button ref={iptalRef} type="button" className="btn2" onClick={kapat}>
            {m.iptal}
          </button>
          {onayDugmesi}
        </div>
      </div>
    </div>
  );
}

import { useId } from "react";
import { SimgeDugmesi } from "../ortak/Dugme";
import { odagiIcerideTut, useIlkOdak } from "../ortak/pencereOdagi";
import { Simge } from "../ortak/Simge";
import { useGozlemciMetinleri } from "./metinler";
import "../codexIzinleri/codexIzinleri.css";

interface AcmaUyarisiProps {
  /** The name of the model that would look. */
  model: string;
  onAc: () => void;
  onKapat: () => void;
}

/** Says where the calls go before a model elsewhere looks at them (v4f.py `uyari_penceresi`). */
export function AcmaUyarisi({ model, onAc, onKapat }: AcmaUyarisiProps) {
  const { uyari: m } = useGozlemciMetinleri();
  const baslik = useId();
  const vazgec = useIlkOdak<HTMLButtonElement>();
  return (
    <div className="x4a-dim">
      <div
        className="cxi-pencere"
        role="dialog"
        aria-modal="true"
        aria-labelledby={baslik}
        data-odak="icinde"
        onKeyDown={(olay) => {
          odagiIcerideTut(olay);
          if (olay.key === "Escape") {
            onKapat();
          }
        }}
      >
        <div className="cxi-pbas">
          <Simge ad="search" boyut={16} />
          <h2 id={baslik}>{m.baslik(model)}</h2>
          <span className="sp" />
          <SimgeDugmesi simge="x" etiket={m.kapat} onClick={onKapat} />
        </div>
        <div className="cxi-govde">
          <p className="cxi-ne">{m.ne(model)}</p>
          <div className="cxi-risk">
            <Simge ad="alert" boyut={16} />
            <span>{m.risk}</span>
          </div>
          <div className="cxi-kalan">
            <span>{m.koruma}</span>
            <ul>
              {m.korumalar.map((koruma) => (
                <li key={koruma}>
                  <Simge ad="check" boyut={14} kalinlik={2} />
                  {koruma}
                </li>
              ))}
            </ul>
          </div>
        </div>
        <div className="cxi-dugmeler">
          <span className="sp" />
          <button ref={vazgec} type="button" className="btn2" onClick={onKapat}>
            {m.vazgec}
          </button>
          <button type="button" className="btn2 cxi-yinede" onClick={onAc}>
            {m.ac}
          </button>
        </div>
      </div>
    </div>
  );
}

import { useEffect, useId, useRef } from "react";
import { SimgeDugmesi } from "../ortak/Dugme";
import { Simge } from "../ortak/Simge";
import { useYerelApiMetinleri } from "./metinler";
import "../codexIzinleri/codexIzinleri.css";

interface AcmaUyarisiProps {
  onAc: () => void;
  onKapat: () => void;
}

/** Says what the local API gives away before it is opened (v4f.py `uyari_penceresi`). */
export function AcmaUyarisi({ onAc, onKapat }: AcmaUyarisiProps) {
  const { uyari: m } = useYerelApiMetinleri();
  const baslik = useId();
  const vazgec = useRef<HTMLButtonElement>(null);
  useEffect(() => vazgec.current?.focus(), []);
  return (
    <div className="x4a-dim">
      <div
        className="cxi-pencere"
        role="dialog"
        aria-modal="true"
        aria-labelledby={baslik}
        onKeyDown={(olay) => {
          if (olay.key === "Escape") {
            onKapat();
          }
        }}
      >
        <div className="cxi-pbas">
          <Simge ad="term" boyut={16} />
          <h2 id={baslik}>{m.baslik}</h2>
          <span className="sp" />
          <SimgeDugmesi simge="x" etiket={m.kapat} onClick={onKapat} />
        </div>
        <div className="cxi-govde">
          <p className="cxi-ne">{m.ne}</p>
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

import { useId, useState } from "react";
import { Anahtar, Satir } from "../ayarlar/parcalar";
import { SimgeDugmesi } from "../ortak/Dugme";
import { odagiIcerideTut, useIlkOdak } from "../ortak/pencereOdagi";
import { Simge } from "../ortak/Simge";
import { useKilitler } from "../politika/kilitler";
import { useTasimaMetinleri } from "./metinler";
import "./tasima.css";

interface TasimaAyariProps {
  acik: boolean;
  onDegistir: (acik: boolean) => void;
  bekliyor: boolean;
  /** The design-data mode draws the warning open. */
  ilkSoru?: boolean;
}

/** The setting that lets a chat go to another provider; it is turned on only after the warning. */
export function TasimaAyari({ acik, onDegistir, bekliyor, ilkSoru = false }: TasimaAyariProps) {
  const m = useTasimaMetinleri();
  const { tasima: kilit } = useKilitler();
  const [soruyor, setSoruyor] = useState(ilkSoru);
  return (
    <>
      <Satir ad={m.ayar} aciklama={m.ayarAciklama} kilit={kilit}>
        <Anahtar
          acik={acik}
          etiket={m.ayar}
          onDegistir={(istenen) => (istenen ? setSoruyor(true) : onDegistir(false))}
          bekliyor={bekliyor}
        />
      </Satir>
      {soruyor && (
        <AcmaUyarisi
          onAc={() => {
            setSoruyor(false);
            onDegistir(true);
          }}
          onKapat={() => setSoruyor(false)}
        />
      )}
    </>
  );
}

/** Says where the history goes and what protects it (v4f.py `uyari_penceresi`). */
function AcmaUyarisi({ onAc, onKapat }: { onAc: () => void; onKapat: () => void }) {
  const m = useTasimaMetinleri();
  const baslik = useId();
  const iptal = useIlkOdak<HTMLButtonElement>();
  return (
    <div className="x4a-dim">
      <div
        className="tas-acma"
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
        <div className="tas-bas">
          <Simge ad="arrow" boyut={16} />
          <h2 id={baslik}>{m.acBasligi}</h2>
          <span className="sp" />
          <SimgeDugmesi simge="x" etiket={m.kapat} onClick={onKapat} />
        </div>
        <p className="tas-risk">
          <Simge ad="alert" boyut={15} />
          <span>{m.uyari}</span>
        </p>
        <div className="tas-koruma">
          <span className="tas-baslik">{m.koruma}</span>
          {[m.korumaOnay, m.korumaSir, m.korumaIz].map((koruma) => (
            <div key={koruma}>
              <Simge ad="check" boyut={14} kalinlik={2} />
              <span>{koruma}</span>
            </div>
          ))}
        </div>
        <div className="tas-dugmeler">
          <button ref={iptal} type="button" className="btn2" onClick={onKapat}>
            {m.iptal}
          </button>
          <button type="button" className="btn2 pri" onClick={onAc}>
            {m.ac}
          </button>
        </div>
      </div>
    </div>
  );
}

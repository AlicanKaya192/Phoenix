import { type ReactNode, useId } from "react";
import { SimgeDugmesi } from "../ortak/Dugme";
import { odagiIcerideTut, useIlkOdak } from "../ortak/pencereOdagi";
import { Simge, type SimgeAdi } from "../ortak/Simge";
import { useYedekMetinleri } from "./metinler";
import "./yedek.css";

interface YedekPenceresiProps {
  simge: SimgeAdi;
  baslik: string;
  /** What agrees to the dialog; without it there is only the way out. */
  onay?: { ad: string; onOnay: () => void; kapali?: boolean };
  /** What the user agreed to is being done; the dialog waits for how it ends. */
  suruyor?: boolean;
  onKapat: () => void;
  children: ReactNode;
}

/** The dialogs of the page (v5c.py `pencere`): a title, what it says, and two buttons. */
export function YedekPenceresi({
  simge,
  baslik,
  onay,
  suruyor = false,
  onKapat,
  children,
}: YedekPenceresiProps) {
  const m = useYedekMetinleri();
  const kimlik = useId();
  const iptal = useIlkOdak<HTMLButtonElement>();
  const kapat = () => {
    if (!suruyor) {
      onKapat();
    }
  };
  return (
    <div className="yed-dim">
      <div
        className="yed-pencere"
        role="dialog"
        aria-modal="true"
        aria-labelledby={kimlik}
        data-odak="icinde"
        onKeyDown={(olay) => {
          odagiIcerideTut(olay);
          if (olay.key === "Escape") {
            kapat();
          }
        }}
      >
        <div className="yed-bas">
          <Simge ad={simge} boyut={16} />
          <h2 id={kimlik}>{baslik}</h2>
          <span className="sp" />
          <SimgeDugmesi simge="x" etiket={m.kapat} onClick={kapat} />
        </div>
        {children}
        <div className="yed-dugmeler">
          <button ref={iptal} type="button" className="btn2" onClick={kapat}>
            {onay ? m.iptal : m.kapat}
          </button>
          {onay && (
            <button
              type="button"
              className="btn2 pri"
              disabled={onay.kapali}
              aria-disabled={suruyor || undefined}
              aria-busy={suruyor || undefined}
              onClick={() => {
                // Not disabled meanwhile: a disabled button would lose the focus.
                if (!suruyor) {
                  onay.onOnay();
                }
              }}
            >
              {onay.ad}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/** What is done to keep the user safe, each with a tick (v5c.py `korumalar`). */
export function Korumalar({ baslik, ogeler }: { baslik: string; ogeler: readonly string[] }) {
  return (
    <div className="yed-koruma">
      <span className="yed-etiket">{baslik}</span>
      {ogeler.map((oge) => (
        <div key={oge}>
          <Simge ad="check" boyut={14} kalinlik={2} />
          <span>{oge}</span>
        </div>
      ))}
    </div>
  );
}

export function Risk({ children }: { children: ReactNode }) {
  return (
    <p className="yed-risk">
      <Simge ad="alert" boyut={15} />
      <span>{children}</span>
    </p>
  );
}

/** Why what the user agreed to was not done. */
export function PencereSorunu({ children }: { children: ReactNode }) {
  return (
    <p className="yed-sorun" role="alert">
      {children}
    </p>
  );
}

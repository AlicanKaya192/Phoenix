import { type ReactNode, useId } from "react";
import { odagiIcerideTut, useIlkOdak } from "../ortak/pencereOdagi";
import { Simge } from "../ortak/Simge";
import { geriGit, useGeri } from "./geri";
import { useMobilMetinleri } from "./metinler";

interface AltSayfaProps {
  baslik: string;
  onKapat: () => void;
  children: ReactNode;
}

/** A page that comes up from below, within the thumb's reach. */
export function AltSayfa({ baslik, onKapat, children }: AltSayfaProps) {
  const m = useMobilMetinleri();
  const kimlik = useId();
  const kapat = useIlkOdak<HTMLButtonElement>();
  useGeri(true, onKapat);
  return (
    <div className="mbl-perde">
      {/* biome-ignore lint/a11y/noStaticElementInteractions: the button below closes it as well */}
      {/* biome-ignore lint/a11y/useKeyWithClickEvents: Escape does the same */}
      <div className="mbl-perde-arka" onClick={geriGit} />
      <div
        className="mbl-alt-sayfa"
        role="dialog"
        aria-modal="true"
        aria-labelledby={kimlik}
        onKeyDown={(olay) => {
          odagiIcerideTut(olay);
          if (olay.key === "Escape") {
            geriGit();
          }
        }}
      >
        <div className="mbl-alt-bas">
          <h2 id={kimlik}>{baslik}</h2>
          <button ref={kapat} type="button" className="ibtn" aria-label={m.kapat} onClick={geriGit}>
            <Simge ad="x" boyut={20} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export interface Secenek<D> {
  deger: D;
  ad: string;
  /** What stands before its name. */
  simge: ReactNode;
}

interface SecimSayfasiProps<D> {
  baslik: string;
  secenekler: readonly Secenek<D>[];
  secili: D;
  onSec: (deger: D) => void;
  onKapat: () => void;
}

/** One of several, each a row wide. */
export function SecimSayfasi<D extends string>({
  baslik,
  secenekler,
  secili,
  onSec,
  onKapat,
}: SecimSayfasiProps<D>) {
  return (
    <AltSayfa baslik={baslik} onKapat={onKapat}>
      <div className="mbl-secenekler">
        {secenekler.map(({ deger, ad, simge }) => (
          <button
            key={deger}
            type="button"
            className="mbl-secenek"
            aria-pressed={deger === secili}
            onClick={() => {
              onSec(deger);
              geriGit();
            }}
          >
            {simge}
            <span className="mbl-kisalt">{ad}</span>
            {deger === secili && <Simge ad="check" boyut={18} />}
          </button>
        ))}
      </div>
    </AltSayfa>
  );
}

import { type ReactNode, useId } from "react";
import { createPortal } from "react-dom";
import { odagiIcerideTut, useIlkOdak } from "../ortak/pencereOdagi";
import { Simge } from "../ortak/Simge";
import { geriGit, useGeri } from "./geri";
import { useMobilMetinleri } from "./metinler";

interface AltSayfaProps {
  baslik: string;
  onKapat: () => void;
  /** Stands across from the button that closes it. */
  sag?: ReactNode;
  children: ReactNode;
}

/**
 * A page that comes up from below, within the thumb's reach. It stands over all of the app: the
 * page it was opened from scrolls, and would cut its end off.
 */
export function AltSayfa({ baslik, onKapat, sag, children }: AltSayfaProps) {
  const m = useMobilMetinleri();
  const kimlik = useId();
  const kapat = useIlkOdak<HTMLButtonElement>();
  useGeri(true, onKapat);
  return createPortal(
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
          <button ref={kapat} type="button" className="ibtn" aria-label={m.kapat} onClick={geriGit}>
            <Simge ad="x" boyut={22} />
          </button>
          <h2 id={kimlik}>{baslik}</h2>
          {sag}
        </div>
        <div className="mbl-alt-govde">{children}</div>
      </div>
    </div>,
    document.querySelector(".mbl") ?? document.body,
  );
}

export interface Secenek<D> {
  deger: D;
  ad: string;
  /** What stands before its name. */
  simge?: ReactNode;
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
    </AltSayfa>
  );
}

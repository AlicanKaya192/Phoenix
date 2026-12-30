import { AjanLogosu } from "../ortak/AjanLogosu";
import { AJAN_ADLARI } from "../ortak/ajanlar";
import { useSeslenmeMetinleri } from "./metinler";
import type { Seslenilen } from "./seslen";
import "./seslenme.css";

interface SeslenmeListesiProps {
  kimlik: string;
  ajanlar: readonly Seslenilen[];
  /** The one Enter takes. */
  secili: Seslenilen;
  /** The chat has not begun: it begins with the one that is picked. */
  yeni: boolean;
  onSec: (ajan: Seslenilen) => void;
}

/** The id of an agent's row, for the field the list belongs to. */
export const satirKimligi = (liste: string, ajan: Seslenilen) => `${liste}-${ajan}`;

/** Whom a message can be said to, above the composer while "@" is being written. */
export function SeslenmeListesi({ kimlik, ajanlar, secili, yeni, onSec }: SeslenmeListesiProps) {
  const m = useSeslenmeMetinleri();
  return (
    <div className="sec-yer">
      <div className="ssl-liste sec-kutu" role="listbox" id={kimlik} aria-label={m.kime}>
        {ajanlar.map((ajan) => (
          <div
            key={ajan}
            id={satirKimligi(kimlik, ajan)}
            className="sec-satir"
            role="option"
            tabIndex={-1}
            aria-selected={ajan === secili}
            // The words stay where they are written: a press must not take the focus.
            onMouseDown={(olay) => {
              olay.preventDefault();
              onSec(ajan);
            }}
          >
            <AjanLogosu tur={ajan} boyut={18} halka="var(--surface)" />
            <b>{AJAN_ADLARI[ajan].ad}</b>
            <span className="ssl-not">{yeni ? m.onunlaBaslar : m.onaGider}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

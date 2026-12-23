import { AJAN_ADLARI, type AjanTuru } from "../ortak/ajanlar";
import { cabaAdi } from "./cabalar";
import { useSecimMetinleri } from "./metinler";

interface CabaSecimiProps {
  /** Whose model works; its CLI picks the effort when the user does not. */
  ajan: AjanTuru;
  /** The efforts the chosen model can work with, from the least on. */
  duzeyler: readonly string[];
  /** `null` leaves it to the agent. */
  secili: string | null;
  onSec: (caba: string | null) => void;
}

/** How hard the chosen model works. */
export function CabaSecimi({ ajan, duzeyler, secili, onSec }: CabaSecimiProps) {
  const m = useSecimMetinleri();
  return (
    <fieldset className="sec-caba" aria-label={m.caba} data-sira="1" data-yon="yatay">
      <b aria-hidden="true">{m.caba}</b>
      <div>
        <button
          type="button"
          aria-pressed={secili === null}
          title={m.kendisiSecer(AJAN_ADLARI[ajan].urun)}
          onClick={() => onSec(null)}
        >
          {m.cabaVarsayilan}
        </button>
        {duzeyler.map((duzey) => (
          <button
            key={duzey}
            type="button"
            aria-pressed={duzey === secili}
            title={duzey}
            onClick={() => onSec(duzey)}
          >
            {cabaAdi(m, ajan, duzey)}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

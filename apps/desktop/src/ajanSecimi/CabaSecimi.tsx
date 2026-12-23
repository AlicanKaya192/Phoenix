import { cabaAdi } from "./cabalar";
import { useSecimMetinleri } from "./metinler";

interface CabaSecimiProps {
  /** The efforts the chosen model can work with, from the least on. */
  duzeyler: readonly string[];
  /** `null` leaves it to the agent. */
  secili: string | null;
  /** The agent's CLI, which picks when the user does not. */
  urun: string;
  onSec: (caba: string | null) => void;
}

/** How hard the chosen model works. */
export function CabaSecimi({ duzeyler, secili, urun, onSec }: CabaSecimiProps) {
  const m = useSecimMetinleri();
  return (
    <fieldset className="sec-caba" aria-label={m.caba} data-sira="1" data-yon="yatay">
      <b aria-hidden="true">{m.caba}</b>
      <div>
        <button
          type="button"
          aria-pressed={secili === null}
          title={m.kendisiSecer(urun)}
          onClick={() => onSec(null)}
        >
          {m.cabaVarsayilan}
        </button>
        {duzeyler.map((duzey) => (
          <button
            key={duzey}
            type="button"
            aria-pressed={duzey === secili}
            onClick={() => onSec(duzey)}
          >
            {cabaAdi(m, duzey)}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

import type { Delivery } from "../protokol/uretilen/Delivery";
import { useSohbetMetinleri } from "./metinler";

const SIRA: readonly Delivery[] = ["queue", "interject", "interrupt"];

interface GonderimSeciciProps {
  secili: Delivery;
  onSec: (gonderim: Delivery) => void;
}

/** How a message written while a turn runs is delivered; shown in the composer's bar. */
export function GonderimSecici({ secili, onSec }: GonderimSeciciProps) {
  const m = useSohbetMetinleri();
  const ad: Record<Delivery, string> = {
    queue: m.kuyrugaAl,
    interject: m.arayaSok,
    interrupt: m.kesVeBaslat,
  };
  return (
    <fieldset className="seg" aria-label={m.gonderimBicimi}>
      {SIRA.map((gonderim) => (
        <button
          key={gonderim}
          type="button"
          className={gonderim === secili ? "on" : undefined}
          aria-pressed={gonderim === secili}
          onClick={() => onSec(gonderim)}
        >
          {ad[gonderim]}
        </button>
      ))}
    </fieldset>
  );
}

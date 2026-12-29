import { Simge, type SimgeAdi } from "../ortak/Simge";
import { useMobilMetinleri } from "./metinler";

const SEKMELER = [
  ["sohbetler", "chat"],
  ["onaylar", "shield"],
  ["istatistik", "grid"],
  ["ayarlar", "gear"],
] as const satisfies readonly (readonly [string, SimgeAdi])[];
export type Sekme = (typeof SEKMELER)[number][0];

interface SekmeCubuguProps {
  acik: Sekme;
  /** How many cards wait. */
  bekleyen: number;
  onSec: (sekme: Sekme) => void;
}

/** The app's pages; below an open chat too, while the keyboard leaves room for them. */
export function SekmeCubugu({ acik, bekleyen, onSec }: SekmeCubuguProps) {
  const m = useMobilMetinleri();
  return (
    <nav className="mbl-sekmeler">
      {SEKMELER.map(([ad, simge]) => {
        const sayi = ad === "onaylar" ? bekleyen : 0;
        return (
          <button
            key={ad}
            type="button"
            aria-label={sayi > 0 ? `${m[ad]}: ${sayi}` : m[ad]}
            aria-current={ad === acik ? "page" : undefined}
            onClick={() => onSec(ad)}
          >
            <Simge ad={simge} boyut={23} />
            {sayi > 0 && <i>{sayi}</i>}
          </button>
        );
      })}
    </nav>
  );
}

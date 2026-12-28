import { createContext, useContext } from "react";
import { Simge } from "../ortak/Simge";
import { useSesliMetinleri } from "../sesli/metinler";

export interface Mikrofon {
  kapali: boolean;
  onDegis: () => void;
}

/** `null` where Phoenix listens to nobody anyway; there is then no button either. */
export const MikrofonBaglami = createContext<Mikrofon | null>(null);

/** The room its button takes on the closed island. */
export const MIKROFON_YERI = 40;

/** In the island's corner: takes the microphone away from Phoenix, and gives it back. */
export function MikrofonDugmesi() {
  const mikrofon = useContext(MikrofonBaglami);
  const { mikrofon: m } = useSesliMetinleri();
  if (!mikrofon) {
    return null;
  }
  const { kapali, onDegis } = mikrofon;
  const ad = kapali ? m.ac : m.kapat;
  return (
    <button
      type="button"
      className={kapali ? "ada-mikrofon kapali" : "ada-mikrofon"}
      aria-label={ad}
      title={ad}
      onClick={onDegis}
    >
      <Simge ad={kapali ? "mic-off" : "mic"} boyut={15} />
    </button>
  );
}

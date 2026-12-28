import { createContext, useContext } from "react";
import { Simge } from "../ortak/Simge";
import { useSesliMetinleri } from "../sesli/metinler";

export interface Mikrofon {
  kapali: boolean;
  onDegis: () => void;
}

/** `null` where Phoenix listens to nobody anyway; there is then no button either. */
export const MikrofonBaglami = createContext<Mikrofon | null>(null);

/** The room its button takes on the closed island, and the words beside it while nobody is heard. */
const DUGME_YERI = 40;
const YAZI_YERI = 128;

export const mikrofonYeri = ({ kapali }: Mikrofon): number =>
  kapali ? DUGME_YERI + YAZI_YERI : DUGME_YERI;

/**
 * In the island's corner: takes the microphone away from Phoenix, and gives it back. That nobody is
 * heard stands beside it for as long as it is so, unless the island says it already.
 */
export function MikrofonDugmesi({ yazisiz = false }: { yazisiz?: boolean }) {
  const mikrofon = useContext(MikrofonBaglami);
  const { mikrofon: m } = useSesliMetinleri();
  if (!mikrofon) {
    return null;
  }
  const { kapali, onDegis } = mikrofon;
  const ad = kapali ? m.ac : m.kapat;
  const yazili = kapali && !yazisiz;
  return (
    <button
      type="button"
      className={["ada-mikrofon", kapali && "kapali", yazili && "yazili"].filter(Boolean).join(" ")}
      aria-label={ad}
      title={ad}
      onClick={onDegis}
    >
      <Simge ad={kapali ? "mic-off" : "mic"} boyut={yazili ? 13 : 15} />
      {yazili && <span className="ada-mikrofon-yazi">{m.kapandi}</span>}
    </button>
  );
}

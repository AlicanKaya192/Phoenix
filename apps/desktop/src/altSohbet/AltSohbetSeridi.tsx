import { Simge } from "../ortak/Simge";
import { useAltSohbetMetinleri } from "./metinler";
import "./altSohbet.css";

interface AltSohbetSeridiProps {
  /** The title of the chat the new one opens under. */
  baslik: string;
  onVazgec: () => void;
}

/** Above the composer of a new chat that opens under another one. */
export function AltSohbetSeridi({ baslik, onVazgec }: AltSohbetSeridiProps) {
  const m = useAltSohbetMetinleri();
  const metin = m.altinda(baslik);
  return (
    <div className="alts">
      <span title={metin}>{metin}</span>
      <button type="button" aria-label={m.vazgec} title={m.vazgec} onClick={onVazgec}>
        <Simge ad="x" boyut={13} />
      </button>
    </div>
  );
}

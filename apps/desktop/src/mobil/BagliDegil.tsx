import { Simge } from "../ortak/Simge";
import { useMobilMetinleri } from "./metinler";

interface BagliDegilProps {
  /** The computer does not know this phone any more. */
  cikarildi: boolean;
  onBaglan: () => void;
}

/** In the middle of every page that has nothing to show without a computer. */
export function BagliDegil({ cikarildi, onBaglan }: BagliDegilProps) {
  const m = useMobilMetinleri();
  return (
    <div className="mbl-bos">
      <Simge ad="wifi" boyut={32} />
      <b>{m.baglantiYok}</b>
      <p role={cikarildi ? "alert" : undefined}>{cikarildi ? m.cikarildi : m.baglantiYokNasil}</p>
      <button type="button" className="mbl-dugme mbl-ana mbl-baglan" onClick={onBaglan}>
        {m.baglantiKur}
      </button>
    </div>
  );
}

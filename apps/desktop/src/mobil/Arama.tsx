import { useIlkOdak } from "../ortak/pencereOdagi";
import { Simge } from "../ortak/Simge";
import { useMobilMetinleri } from "./metinler";

interface AramaProps {
  deger: string;
  onDegis: (deger: string) => void;
  /** The keyboard comes with it. */
  hemen?: boolean;
}

export function Arama({ deger, onDegis, hemen }: AramaProps) {
  const m = useMobilMetinleri();
  const kutu = useIlkOdak<HTMLInputElement>();
  return (
    <label className="mbl-ara">
      <Simge ad="search" boyut={18} />
      <input
        ref={hemen ? kutu : null}
        type="search"
        aria-label={m.ara}
        placeholder={m.ara}
        value={deger}
        onChange={(olay) => onDegis(olay.target.value)}
      />
    </label>
  );
}

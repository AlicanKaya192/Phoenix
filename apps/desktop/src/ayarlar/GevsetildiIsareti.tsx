import { Simge } from "../ortak/Simge";
import { useAyarMetinleri } from "./metinler";

/** The yellow mark the design's note promises next to a loosened setting. */
export function GevsetildiIsareti() {
  const m = useAyarMetinleri();
  return (
    <span className="ay-gevsek">
      <Simge ad="alert" boyut={12} kalinlik={2} />
      {m.gevsetildi}
    </span>
  );
}

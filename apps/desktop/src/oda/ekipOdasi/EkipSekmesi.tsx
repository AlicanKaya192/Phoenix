import { type ReactNode, useState } from "react";
import { EkipHaritasi, type EkipHaritasiProps } from "../harita/EkipHaritasi";
import { useEkipOdasiMetinleri } from "./metinler";
import "./ekipOdasi.css";

interface EkipSekmesiProps extends EkipHaritasiProps {
  /** Draws the room with the switch in its strip; without it there is only the map. */
  oda?: (secici: ReactNode) => ReactNode;
  ilkOda?: boolean;
}

/** The team's tab: its map, or its room. */
export function EkipSekmesi({ oda, ilkOda = false, ...harita }: EkipSekmesiProps) {
  const m = useEkipOdasiMetinleri();
  const [odada, setOdada] = useState(ilkOda);
  if (!oda) {
    return <EkipHaritasi {...harita} />;
  }
  const secici = (
    <fieldset className="seg eko-secici" aria-label={m.bolumler}>
      {[
        { oda: false, ad: m.grafik },
        { oda: true, ad: m.oda },
      ].map((bolum) => (
        <button
          key={bolum.ad}
          type="button"
          className={bolum.oda === odada ? "on" : undefined}
          aria-pressed={bolum.oda === odada}
          onClick={() => setOdada(bolum.oda)}
        >
          {bolum.ad}
        </button>
      ))}
    </fieldset>
  );
  return odada ? oda(secici) : <EkipHaritasi {...harita} secici={secici} />;
}

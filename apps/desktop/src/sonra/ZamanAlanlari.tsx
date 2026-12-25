import { useContext } from "react";
import { AcilirSecim } from "../ayarlar/AcilirSecim";
import { DilBaglami } from "../dil/dil";
import { useSonraMetinleri } from "./metinler";
import { gunSecenekleri } from "./sonraDurumu";

export interface ZamanAlani {
  gun: number;
  saat: string;
}

interface ZamanAlanlariProps {
  alan: ZamanAlani;
  onDegis: (alan: ZamanAlani) => void;
  /** Enter in the field of the time. */
  onOnay: () => void;
  simdi: Date;
}

/** A day and a time of it, by the computer's clock. */
export function ZamanAlanlari({ alan, onDegis, onOnay, simdi }: ZamanAlanlariProps) {
  const m = useSonraMetinleri();
  const dil = useContext(DilBaglami);
  return (
    <div className="snr-alanlar">
      <AcilirSecim
        etiket={m.gun}
        secenekler={gunSecenekleri(alan.gun, simdi, dil)}
        secili={String(alan.gun)}
        onSec={(gun) => onDegis({ ...alan, gun: Number(gun) })}
      />
      <input
        className="inp mono snr-saat"
        aria-label={m.saat}
        value={alan.saat}
        onChange={(olay) => onDegis({ ...alan, saat: olay.target.value })}
        onKeyDown={(olay) => {
          // It lies within the composer's form, which would send the message.
          if (olay.key === "Enter") {
            olay.preventDefault();
            onOnay();
          }
        }}
      />
    </div>
  );
}

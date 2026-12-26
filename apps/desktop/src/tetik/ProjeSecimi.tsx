import { useState } from "react";
import { AcilirSecim } from "../ayarlar/AcilirSecim";
import { IkincilDugme } from "../ortak/Dugme";
import { klasorAdi } from "../ortak/projeKlasoru";
import { useTetikMetinleri } from "./metinler";

interface ProjeSecimiProps {
  etiket: string;
  /** Empty while none is picked. */
  secili: string;
  projeler: readonly string[];
  onSec: (klasor: string) => void;
  /** Lets the user pick another folder; absent where the shell cannot. */
  onKlasorSec?: () => Promise<string | null>;
}

export function ProjeSecimi({ etiket, secili, projeler, onSec, onKlasorSec }: ProjeSecimiProps) {
  const m = useTetikMetinleri();
  const [eklenen, setEklenen] = useState<string | null>(null);
  const klasorler = [...new Set([secili, eklenen, ...projeler])].filter((yol): yol is string =>
    Boolean(yol),
  );
  return (
    <div className="tet-proje">
      {klasorler.length > 0 && (
        <AcilirSecim
          etiket={etiket}
          secenekler={[
            ...(secili ? [] : [{ deger: "", ad: m.projeSec }]),
            ...klasorler.map((yol) => ({ deger: yol, ad: klasorAdi(yol) })),
          ]}
          secili={secili}
          onSec={onSec}
        />
      )}
      {onKlasorSec && (
        <IkincilDugme
          simge="folder"
          onClick={() =>
            void onKlasorSec().then((yol) => {
              if (yol) {
                setEklenen(yol);
                onSec(yol);
              }
            })
          }
        >
          {m.baskaKlasor}
        </IkincilDugme>
      )}
    </div>
  );
}

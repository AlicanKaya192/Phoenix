import { useAdaMetinleri } from "../ada/metinler";
import { sesliSohbetiUnut } from "../ada/sesliSohbetKaydi";
import { Grup } from "../ayarlar/parcalar";
import type { Istemci } from "../protokol/istemci";
import { type AjaninModeli, AjanModelSecimi } from "../sorulanModel/AjanModelSecimi";

interface BaslangicModeliProps {
  cekirdek: Pick<Istemci, "istek">;
  secili: AjaninModeli;
  onSec: (secilen: AjaninModeli) => void;
}

/** Whom the user speaks with when they call the island, and how hard it works. */
export function BaslangicModeli({ cekirdek, secili, onSec }: BaslangicModeliProps) {
  const { ayar: m } = useAdaMetinleri();
  return (
    <Grup baslik={m.baslangic}>
      <div className="ada-baslangic">
        <span className="help">{m.baslangicAciklama}</span>
        <AjanModelSecimi
          cekirdek={cekirdek}
          etiket={m.baslangic}
          secili={secili}
          birak={m.baslangicBirak}
          onSec={(secilen) => {
            // What was spoken of so far goes on with the one before; the next call is for this one.
            sesliSohbetiUnut();
            onSec(secilen);
          }}
        />
        {!secili.runs_on && <span className="help">{m.baslangicYok}</span>}
      </div>
    </Grup>
  );
}

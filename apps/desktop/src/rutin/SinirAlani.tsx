import { useContext } from "react";
import { Anahtar, Satir } from "../ayarlar/parcalar";
import { DilBaglami } from "../dil/dil";
import { type Seviyeler, SeviyeSecimi, useOdemeli } from "../ortak/isSiniri";
import { useRutinMetinleri } from "./metinler";
import { tutarAlani, tutarOku } from "./rutinDurumu";

interface SinirAlaniProps {
  sinirli: boolean;
  onSinirli: (sinirli: boolean) => void;
  /** The amount as it is written. */
  deger: string;
  onDeger: (deger: string) => void;
  /** What the amount is called, and what the level is. */
  ad: string;
  seviyeAdi: string;
  aciklama: string;
  seviyeler: Seviyeler;
}

/** What the user keeps of it: `null` for no limit, and nothing for what cannot be read. */
export function sinirOku(sinirli: boolean, deger: string): number | null {
  return sinirli ? (tutarOku(deger) ?? 0) : null;
}

/** Whether what works by itself is held to a limit, and to which. */
export function SinirAlani({
  sinirli,
  onSinirli,
  deger,
  onDeger,
  ad,
  seviyeAdi,
  aciklama,
  seviyeler,
}: SinirAlaniProps) {
  const f = useRutinMetinleri().form;
  const odemeli = useOdemeli();
  const dil = useContext(DilBaglami);
  return (
    <>
      <Satir ad={f.sinirKoy} aciklama={sinirli ? "" : f.sinirsiz}>
        <Anahtar acik={sinirli} etiket={f.sinirKoy} onDegistir={onSinirli} />
      </Satir>
      {sinirli && (
        <Satir ad={odemeli ? ad : seviyeAdi} aciklama={aciklama}>
          {odemeli ? (
            <input
              className="inp mono rtn-kisa"
              aria-label={ad}
              value={deger}
              spellCheck={false}
              onChange={(olay) => onDeger(olay.target.value)}
            />
          ) : (
            <SeviyeSecimi
              etiket={seviyeAdi}
              seviyeler={seviyeler}
              secili={tutarOku(deger)}
              onSec={(mikro) => onDeger(tutarAlani(mikro, dil))}
            />
          )}
        </Satir>
      )}
    </>
  );
}

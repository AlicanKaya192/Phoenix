import { useState } from "react";
import type { Tekrar } from "../durum/sohbet";
import { AJAN_ADLARI, type AjanTuru } from "../ortak/ajanlar";
import { IkincilDugme } from "../ortak/Dugme";
import { Simge } from "../ortak/Simge";
import { aracHedefi, komutMu } from "./arac";
import { useSohbetMetinleri } from "./metinler";

interface TekrarKartiProps {
  tekrar: Tekrar;
  ajan: AjanTuru;
  /** Stops the session; absent where the session cannot be stopped from here. */
  onDurdur?: () => void;
}

/** The agent is calling the same thing again and again. */
export function TekrarKarti({ tekrar, ajan, onDurdur }: TekrarKartiProps) {
  const m = useSohbetMetinleri();
  const [devam, setDevam] = useState(false);
  const ad = AJAN_ADLARI[ajan].ad;
  const komut = komutMu(tekrar.arac);
  const baslik = komut
    ? m.tekrarKomut(ad, tekrar.sayi)
    : m.tekrarArac(ad, tekrar.arac, tekrar.sayi);
  const oneri = tekrar.durdurOner && onDurdur !== undefined && !devam;

  return (
    <div className="perm x4a-warn" role="alert">
      <div className="phead">
        <Simge ad="loop" boyut={16} renk="var(--warn)" />
        <b>{baslik}</b>
        <span className="sp" />
      </div>
      {tekrar.girdi !== null && (
        <div className="cmd mono">
          {komut && <span className="faint">$ </span>}
          {aracHedefi(tekrar.arac, tekrar.girdi)}
        </div>
      )}
      {(tekrar.ozet || oneri) && (
        <div className="x4a-act">
          <span>
            {tekrar.ozet?.map((parca) =>
              parca.kod ? <code key={parca.metin}>{parca.metin}</code> : parca.metin,
            )}
          </span>
          {oneri && (
            <>
              <IkincilDugme onClick={() => setDevam(true)}>{m.devamEtsin}</IkincilDugme>
              <IkincilDugme cesit="birincil" onClick={onDurdur}>
                {m.durdur}
              </IkincilDugme>
            </>
          )}
        </div>
      )}
    </div>
  );
}

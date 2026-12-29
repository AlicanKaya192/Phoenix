import { useEffect, useState } from "react";
import type { PhoneInvitation } from "../protokol/uretilen/PhoneInvitation";
import { Karekod } from "./Karekod";
import { ikiyeBol, kalanSure } from "./kalanSure";
import { useTelefonMetinleri } from "./metinler";
import "./telefon.css";

interface EslesmeProps {
  davet: PhoneInvitation;
  bekliyor: boolean;
  /** The user has already said here that the codes are the same. */
  onaylandi: boolean;
  onAyni: () => void;
  onVazgec: () => void;
  simdi?: () => number;
}

/** The code a phone is to read, and then the one both screens have to show. */
export function Eslesme({
  davet,
  bekliyor,
  onaylandi,
  onAyni,
  onVazgec,
  simdi = Date.now,
}: EslesmeProps) {
  const m = useTelefonMetinleri();
  const kalan = useKalan(davet.until_ms, simdi);

  if (davet.stage === "asked") {
    return (
      <div className="tlf-esle">
        <div className="tlf-metin" role="status">
          <b>{m.dogrula(davet.name)}</b>
          <output className="tlf-sayi mono" aria-label={m.kod}>
            {ikiyeBol(davet.code)}
          </output>
          <p>{onaylandi ? m.telefondaOnayla : m.ayniMi}</p>
          <div className="tlf-dugmeler">
            <button type="button" className="btn2" disabled={bekliyor} onClick={onVazgec}>
              {m.degil}
            </button>
            {!onaylandi && (
              <button type="button" className="btn2 pri" disabled={bekliyor} onClick={onAyni}>
                {m.ayni}
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="tlf-esle">
      <Karekod satirlar={davet.qr} etiket={m.kodResmi} />
      <div className="tlf-metin">
        <p>{m.okut}</p>
        <p>{m.yazarak}</p>
        <Haneler sayi={davet.digits} etiket={m.sayi} />
        <div className="tlf-dugmeler">
          <button type="button" className="btn2" disabled={bekliyor} onClick={onVazgec}>
            {m.vazgec}
          </button>
        </div>
        <span className="faint">{m.kalan(kalan)}</span>
      </div>
    </div>
  );
}

/** A box for each digit, as the phone has one for each. */
function Haneler({ sayi, etiket }: { sayi: string; etiket: string }) {
  const haneler = [...sayi].map((rakam, sira) => ({ rakam, sira }));
  return (
    <output className="tlf-haneler mono" aria-label={etiket}>
      {haneler.map(({ rakam, sira }) => (
        <span key={sira}>{rakam}</span>
      ))}
    </output>
  );
}

function useKalan(bitis: number, simdi: () => number): string {
  const [an, setAn] = useState(simdi);
  useEffect(() => {
    const saat = setInterval(() => setAn(simdi()), 1000);
    return () => clearInterval(saat);
  }, [simdi]);
  return kalanSure(bitis - an);
}

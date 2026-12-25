import { useContext, useState } from "react";
import { DilBaglami } from "../dil/dil";
import { oklarlaGez, useAcilirMenu } from "../ortak/acilirMenu";
import { IkincilDugme, SimgeDugmesi } from "../ortak/Dugme";
import { Simge } from "../ortak/Simge";
import { useSonraMetinleri } from "./metinler";
import { anYaz, basHarf, hazirZamanlar, ilkAlanlar, yazilanAn } from "./sonraDurumu";
import { ZamanAlanlari } from "./ZamanAlanlari";
import "./sonra.css";

interface ZamanDugmesiProps {
  /** When the message that is written goes out; `null` for at once. */
  secili: number | null;
  onSec: (ms: number | null) => void;
  /** When the agent has usage again, if it has none now and its CLI said. */
  yenilenmeMs: number | null;
  /** Why no time can be picked, said in place of the times. */
  engel: string | null;
  simdi: () => Date;
}

/** In the composer's bar: picks when the message goes out, and shows it (v5a.py `saatli_mesaj`). */
export function ZamanDugmesi({ secili, onSec, yenilenmeMs, engel, simdi }: ZamanDugmesiProps) {
  const m = useSonraMetinleri();
  const dil = useContext(DilBaglami);
  const { acik, dugme, menu, degistir, kapat } = useAcilirMenu();
  const an = simdi();
  const sec = (ms: number) => {
    kapat();
    onSec(ms);
  };
  return (
    <span className="snr-yer">
      {secili === null ? (
        <SimgeDugmesi
          ref={dugme}
          simge="saat"
          boyut={17}
          cesit="cerceveli"
          etiket={m.zamanla}
          onClick={degistir}
        />
      ) : (
        <span className="chip snr-cip">
          <button ref={dugme} type="button" title={m.zamaniDegistir} onClick={degistir}>
            <Simge ad="saat" boyut={14} />
            <span>{basHarf(m.gonderilecek(anYaz(secili, an, dil)), dil)}</span>
          </button>
          <button
            type="button"
            className="snr-kaldir"
            aria-label={m.zamaniKaldir}
            title={m.zamaniKaldir}
            onClick={() => onSec(null)}
          >
            <Simge ad="x" boyut={10} kalinlik={2.4} />
          </button>
        </span>
      )}
      {acik && (
        <div ref={menu} className="acilir-kutu snr-menu" role="dialog" aria-label={m.zamanla}>
          {engel === null ? (
            <Zamanlar secili={secili} yenilenmeMs={yenilenmeMs} an={an} onSec={sec} />
          ) : (
            <p className="snr-sorun" role="alert">
              {engel}
            </p>
          )}
        </div>
      )}
    </span>
  );
}

interface ZamanlarProps {
  secili: number | null;
  yenilenmeMs: number | null;
  an: Date;
  onSec: (ms: number) => void;
}

function Zamanlar({ secili, yenilenmeMs, an, onSec }: ZamanlarProps) {
  const m = useSonraMetinleri();
  const dil = useContext(DilBaglami);
  const [alan, setAlan] = useState(() => ilkAlanlar(secili, an));
  const [gecersiz, setGecersiz] = useState(false);
  const yazilaniSec = () => {
    const ms = yazilanAn(alan.gun, alan.saat, new Date());
    if (ms === null) {
      setGecersiz(true);
    } else {
      onSec(ms);
    }
  };
  return (
    <>
      <fieldset
        className="snr-hazir"
        aria-label={m.zamanla}
        onKeyDown={(olay) => oklarlaGez(olay, "button")}
      >
        {hazirZamanlar(an, yenilenmeMs).map(({ ad, ms }) => (
          <button key={ad} type="button" className="acilir-oge" onClick={() => onSec(ms)}>
            <span>{m.hazir[ad]}</span>
            <span className="sp" />
            <span className="faint">{basHarf(anYaz(ms, an, dil), dil)}</span>
          </button>
        ))}
      </fieldset>
      <div className="snr-baska">
        <span className="flbl">{m.baskaZaman}</span>
        <div className="snr-sira">
          <ZamanAlanlari alan={alan} onDegis={setAlan} onOnay={yazilaniSec} simdi={an} />
          <IkincilDugme onClick={yazilaniSec}>{m.sec}</IkincilDugme>
        </div>
        {gecersiz && (
          <p className="snr-sorun" role="alert">
            {m.redler.bad_time}
          </p>
        )}
      </div>
    </>
  );
}

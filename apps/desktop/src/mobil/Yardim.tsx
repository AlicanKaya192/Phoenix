import { Simge, type SimgeAdi } from "../ortak/Simge";
import { AltSayfa } from "./AltSayfa";
import { useMobilMetinleri } from "./metinler";

const KAYNAK = "https://github.com/AlicanKaya192/Phoenix";

/** What people ask of the phone's app, and the way to Phoenix's own page. */
export function Yardim({ onKapat }: { onKapat: () => void }) {
  const m = useMobilMetinleri();
  return (
    <AltSayfa baslik={m.yardim} onKapat={onKapat}>
      <div className="mbl-sorular">
        {m.sorular.map(({ soru, cevap }) => (
          <details key={soru} className="mbl-soru">
            <summary className="mbl-soru-bas">{soru}</summary>
            <p className="mbl-soru-cevap">{cevap}</p>
          </details>
        ))}
      </div>
      <Disari simge="kod" ad={m.github} adres={KAYNAK} />
      <Disari simge="alert" ad={m.sorunBildir} adres={`${KAYNAK}/issues`} />
    </AltSayfa>
  );
}

/** Opens in the phone's browser. */
function Disari({ simge, ad, adres }: { simge: SimgeAdi; ad: string; adres: string }) {
  return (
    <button type="button" className="mbl-secenek" onClick={() => window.PhoenixDevice?.open(adres)}>
      <Simge ad={simge} boyut={20} />
      <span className="mbl-kisalt">{ad}</span>
      <Simge ad="dis" boyut={16} />
    </button>
  );
}

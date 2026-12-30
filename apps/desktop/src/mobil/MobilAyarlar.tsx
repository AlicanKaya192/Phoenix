import { useState } from "react";
import { useDilSecimi } from "../dil/DilSaglayici";
import { DILLER, type Dil } from "../dil/dil";
import { Simge } from "../ortak/Simge";
import { THEMES, type ThemeChoice } from "../tema/tema";
import { SecimSayfasi } from "./AltSayfa";
import { BuTelefon } from "./BuTelefon";
import type { MobilKabuk } from "./kabuk";
import { SurumSatiri } from "./MobilGuncelleme";
import { useMobilMetinleri } from "./metinler";
import type { Bilgisayar } from "./useBilgisayar";
import { Yardim } from "./Yardim";

interface MobilAyarlarProps {
  kabuk: MobilKabuk;
  bilgisayar: Bilgisayar;
  eslesik: boolean;
  onBaglan: () => void;
  /** Of the app; absent where it cannot be updated from here. */
  surum: string | undefined;
  tema: ThemeChoice;
  onTema: (tema: ThemeChoice) => void;
}

/** Each language by its own name, for whoever reads only that one. */
function dilinAdi(dil: Dil): string {
  return new Intl.DisplayNames([dil], { type: "language" }).of(dil) ?? dil;
}

export function MobilAyarlar({
  kabuk,
  bilgisayar,
  eslesik,
  onBaglan,
  surum,
  tema,
  onTema,
}: MobilAyarlarProps) {
  const m = useMobilMetinleri();
  const [dil, dilDegistir] = useDilSecimi();
  const [soruyor, setSoruyor] = useState(false);
  const [secilen, setSecilen] = useState<"tema" | "dil" | "yardim" | null>(null);
  const unut = async () => {
    await kabuk.unut();
    await bilgisayar.yenile();
  };
  return (
    <>
      <section className="mbl-grup">
        <h2>{m.bilgisayar}</h2>
        {eslesik ? (
          <div className="mbl-kart">
            <b>{bilgisayar.ad}</b>
            <p>{soruyor ? m.unutEmin : m.unutAciklama}</p>
            {soruyor ? (
              <div className="mbl-iki">
                <button type="button" className="mbl-dugme" onClick={() => setSoruyor(false)}>
                  {m.vazgec}
                </button>
                <button type="button" className="mbl-dugme mbl-ana" onClick={() => void unut()}>
                  {m.unut}
                </button>
              </div>
            ) : (
              <button type="button" className="mbl-dugme" onClick={() => setSoruyor(true)}>
                {m.unut}
              </button>
            )}
          </div>
        ) : (
          <div className="mbl-kart">
            <b>{m.baglantiYok}</b>
            <p>{m.baglantiYokNasil}</p>
            <button type="button" className="mbl-dugme mbl-ana" onClick={onBaglan}>
              {m.baglantiKur}
            </button>
          </div>
        )}
      </section>
      {eslesik && <BuTelefon kabuk={kabuk} yetki={bilgisayar.yetki} />}
      <section className="mbl-grup">
        <SecimSatiri
          ad={m.tema}
          deger={tema === "sistem" ? m.sistem : m.temalar[tema]}
          onAc={() => setSecilen("tema")}
        />
        <SecimSatiri ad={m.dil} deger={dilinAdi(dil)} onAc={() => setSecilen("dil")} />
        <SecimSatiri ad={m.yardim} deger="" onAc={() => setSecilen("yardim")} />
      </section>
      {surum && (
        <section className="mbl-grup">
          <SurumSatiri surum={surum} />
        </section>
      )}
      {secilen === "yardim" && <Yardim onKapat={() => setSecilen(null)} />}
      {secilen === "tema" && (
        <SecimSayfasi<ThemeChoice>
          baslik={m.tema}
          secenekler={[
            ...THEMES.map((aday) => ({
              deger: aday,
              ad: m.temalar[aday],
              // It wears its own theme.
              simge: <span className="mbl-tema" data-tema={aday} aria-hidden="true" />,
            })),
            { deger: "sistem", ad: m.sistem, simge: <Simge ad="phone" boyut={20} /> },
          ]}
          secili={tema}
          onSec={onTema}
          onKapat={() => setSecilen(null)}
        />
      )}
      {secilen === "dil" && (
        <SecimSayfasi<Dil>
          baslik={m.dil}
          secenekler={DILLER.map((aday) => ({ deger: aday, ad: dilinAdi(aday) }))}
          secili={dil}
          onSec={dilDegistir}
          onKapat={() => setSecilen(null)}
        />
      )}
    </>
  );
}

interface SecimSatiriProps {
  ad: string;
  deger: string;
  onAc: () => void;
}

/** A setting with what it is now; its choices come up from below. */
function SecimSatiri({ ad, deger, onAc }: SecimSatiriProps) {
  return (
    <button type="button" className="mbl-alan" onClick={onAc}>
      <span>{ad}</span>
      <span className="mbl-degeri">
        <span className="mbl-kisalt">{deger}</span>
        <Simge ad="chevr" boyut={16} />
      </span>
    </button>
  );
}

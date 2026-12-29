import { Simge } from "../ortak/Simge";
import { Akis } from "../sohbet/Akis";
import { type BekleyenKart, yalnizKart } from "./bekleyenler";
import type { MobilKabuk } from "./kabuk";
import { useMobilMetinleri } from "./metinler";
import type { Bilgisayar } from "./useBilgisayar";
import { useCevaplar } from "./useCevaplar";

interface OnaylarProps {
  kabuk: MobilKabuk;
  bilgisayar: Bilgisayar;
  kartlar: readonly BekleyenKart[];
  onAc: (kimlik: string) => void;
}

/** What waits for the user in any of the chats (ekranlar.py `phone`). */
export function Onaylar({ kabuk, bilgisayar, kartlar, onAc }: OnaylarProps) {
  const m = useMobilMetinleri();
  if (kartlar.length === 0) {
    return (
      <div className="mbl-bos">
        <Simge ad="shield" boyut={28} />
        <b>{m.onayYok}</b>
      </div>
    );
  }
  return (
    <>
      {!bilgisayar.yetki.answers && <p className="mbl-not">{m.onayVeremez}</p>}
      {kartlar.map((bekleyen) => (
        <section key={bekleyen.kart.istekKimligi} className="mbl-onay">
          <button
            type="button"
            className="mbl-nerede"
            onClick={() => onAc(bekleyen.sohbet.session_id)}
          >
            {bekleyen.sohbet.title}
            <Simge ad="chevr" boyut={14} />
          </button>
          <OnayKarti kabuk={kabuk} bilgisayar={bilgisayar} bekleyen={bekleyen} />
        </section>
      ))}
      {bilgisayar.yetki.answers && <p className="mbl-not mbl-ortada">{m.parmakIzi}</p>}
    </>
  );
}

interface OnayKartiProps {
  kabuk: MobilKabuk;
  bilgisayar: Bilgisayar;
  bekleyen: BekleyenKart;
}

function OnayKarti({ kabuk, bilgisayar, bekleyen }: OnayKartiProps) {
  const cevaplar = useCevaplar(kabuk, bilgisayar, bekleyen.sohbet.session_id);
  return <Akis ogeler={[yalnizKart(bekleyen)]} {...cevaplar} />;
}

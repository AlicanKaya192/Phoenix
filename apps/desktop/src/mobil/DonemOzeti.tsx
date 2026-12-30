import { useContext, useMemo, useState } from "react";
import { DilBaglami } from "../dil/dil";
import { modelAdi } from "../ortak/modelAdi";
import { kisaSayi } from "../ortak/sayi";
import {
  type AjaniBul,
  arasi,
  gunBasi,
  gunlukToken,
  type Kayitlar,
  kullanimOzeti,
  seriler,
} from "./kullanim";
import { ModelListesi } from "./ModelListesi";
import { useMobilMetinleri } from "./metinler";

/** How many days each period has; the whole has no end. */
const DONEMLER = { hepsi: null, otuzGun: 30, yediGun: 7 } as const;
type Donem = keyof typeof DONEMLER;
const DONEM_ADLARI = Object.keys(DONEMLER) as Donem[];
const YOK = "–";

interface DonemOzetiProps {
  kayitlar: Kayitlar;
  bugun: number;
  /** The day of the first record. */
  ilk: number;
  ajaniBul: AjaniBul;
}

/** A period in eight numbers, and the models it was done with. */
export function DonemOzeti({ kayitlar, bugun, ilk, ajaniBul }: DonemOzetiProps) {
  const m = useMobilMetinleri();
  const dil = useContext(DilBaglami);
  const [donem, setDonem] = useState<Donem>("hepsi");
  const { ozet, etkin, seri } = useMemo(() => {
    const gunSayisi = DONEMLER[donem];
    const icinde = gunSayisi ? arasi(kayitlar, gunBasi(bugun, 1 - gunSayisi)) : kayitlar;
    const gunler = gunlukToken(icinde.turlar);
    return {
      ozet: kullanimOzeti(icinde, ajaniBul),
      etkin: gunler.size,
      seri: seriler(gunler, bugun),
    };
  }, [kayitlar, bugun, ajaniBul, donem]);
  const saat = ozet.saatler.indexOf(Math.max(...ozet.saatler));
  const saatAdi = new Intl.DateTimeFormat(dil, { hour: "2-digit", minute: "2-digit" }).format(
    new Date(bugun).setHours(saat),
  );
  const enCok = ozet.modeller[0];
  // Where a period reaches back before the first record, it counts the same as a shorter one.
  const ayniKalan = kayitlar.turlar.length > 0 && ilk > gunBasi(bugun, 1 - DONEMLER.otuzGun);
  const ilkGun = new Intl.DateTimeFormat(dil, { dateStyle: "long" }).format(ilk);
  return (
    <>
      <fieldset className="mbl-secim" aria-label={m.donem}>
        {DONEM_ADLARI.map((aday) => (
          <button
            key={aday}
            type="button"
            aria-pressed={aday === donem}
            onClick={() => setDonem(aday)}
          >
            {m.donemler[aday]}
          </button>
        ))}
      </fieldset>
      {ayniKalan && <p className="mbl-ilk-kayit">{m.ilkKayit(ilkGun)}</p>}
      <dl className="mbl-ozet">
        {(
          [
            [m.token, kisaSayi(ozet.token)],
            [m.oturum, ozet.sohbetler.length],
            [m.tur, ozet.tur],
            [m.etkinGun, etkin],
            [m.seri, m.gunSayisi(seri.simdiki)],
            [m.enUzunSeri, m.gunSayisi(seri.enUzun)],
            [m.yogunSaat, ozet.token > 0 ? saatAdi : YOK],
            [m.cokModel, enCok ? modelAdi(enCok.model) : YOK],
          ] as const
        ).map(([ad, deger]) => (
          <div key={ad}>
            <dt>{ad}</dt>
            <dd>{deger}</dd>
          </div>
        ))}
      </dl>
      {ozet.modeller.length > 0 && (
        <section className="mbl-grup">
          <h2>{m.modeller}</h2>
          <div className="mbl-kart">
            <ModelListesi modeller={ozet.modeller} toplam={ozet.token} />
          </div>
        </section>
      )}
    </>
  );
}

import { type CSSProperties, useContext } from "react";
import { AcilirSecim } from "../ayarlar/AcilirSecim";
import { Anahtar, Grup, Satir } from "../ayarlar/parcalar";
import { DilBaglami } from "../dil/dil";
import { IkincilDugme, SimgeDugmesi } from "../ortak/Dugme";
import { Simge } from "../ortak/Simge";
import { useSesMetinleri } from "./metinler";
import { SesBaglami, type SesGorunumu } from "./SesSaglayici";
import { EN_COK_DUZEY, HAZIR_SESLER, SES_OLAYLARI, type SesOlayi } from "./sesAyari";
import "./sesler.css";

/** The notification sounds (v5c.py `sesler`); nothing where no sound can be made. */
export function SesAyarlari() {
  const m = useSesMetinleri();
  const sesler = useContext(SesBaglami);
  if (!sesler) {
    return null;
  }
  const { acik, duzey } = sesler.ayar;
  return (
    <Grup
      baslik={m.grup}
      ek={<span className="ses-durum">{acik ? m.durum.acik : m.durum.kapali}</span>}
    >
      <Satir ad={m.grup} aciklama={m.aciklama}>
        <span className="ses-simge">
          <Simge ad={acik ? "ses" : "sessiz"} />
        </span>
        <Anahtar
          acik={acik}
          etiket={m.grup}
          onDegistir={(yeni) => sesler.onDegistir({ acik: yeni })}
        />
      </Satir>
      <fieldset
        className={acik ? "ses-alanlar" : "ses-alanlar ses-kapali"}
        aria-label={m.secenekler}
        disabled={!acik}
      >
        {SES_OLAYLARI.map((olay) => (
          <OlaySatiri key={olay} olay={olay} sesler={sesler} />
        ))}
        <ZilSatiri sesler={sesler} />
        <Satir ad={m.duzey}>
          <DuzeySurgusu duzey={duzey} onDuzey={(yeni) => sesler.onDegistir({ duzey: yeni })} />
        </Satir>
      </fieldset>
    </Grup>
  );
}

function OlaySatiri({ olay, sesler }: { olay: SesOlayi; sesler: SesGorunumu }) {
  const m = useSesMetinleri();
  const ad = m.olaylar[olay];
  const secili = sesler.ayar.olaylar[olay];
  const secenekler = [
    ...HAZIR_SESLER.map((ses) => ({ deger: ses, ad: m.sesler[ses] })),
    ...(sesler.ayar.dosyadan ? [{ deger: "ozel" as const, ad: m.ozelZil }] : []),
    { deger: "yok" as const, ad: m.sesler.yok },
  ];
  return (
    <Satir ad={ad}>
      <AcilirSecim
        etiket={ad}
        secenekler={secenekler}
        secili={secili}
        onSec={(secim) => sesler.onOlay(olay, secim)}
      />
      {secili === "yok" ? (
        <span className="ses-bos" />
      ) : (
        <SimgeDugmesi
          simge="oynat"
          boyut={14}
          cesit="cerceveli"
          etiket={m.dinle(ad)}
          onClick={() => sesler.onDinle(olay)}
        />
      )}
    </Satir>
  );
}

function ZilSatiri({ sesler }: { sesler: SesGorunumu }) {
  const m = useSesMetinleri();
  const { zil, zilSorunu, hazirDonuldu } = sesler;
  const { dosyadan } = sesler.ayar;
  const secenekler = [
    ...(dosyadan ? [{ deger: "dosya" as const, ad: zil ?? zilSorunu?.ad ?? m.ozelZil }] : []),
    { deger: "yok" as const, ad: m.sesler.yok },
  ];
  return (
    <>
      <Satir ad={m.ozelZil} aciklama={m.ozelZilAciklama}>
        <AcilirSecim
          etiket={m.ozelZil}
          mono
          secenekler={secenekler}
          secili={dosyadan ? "dosya" : "yok"}
          onSec={(secim) => {
            if (secim === "yok" && dosyadan) {
              sesler.onZilBirak();
            }
          }}
        />
        <IkincilDugme onClick={sesler.onZilSec}>{m.dosyaSec}</IkincilDugme>
      </Satir>
      {/* Always there, so that a screen reader speaks what appears in it. */}
      <div className="ses-sorun" role="status">
        {zilSorunu && (
          <>
            <Simge ad="alert" boyut={15} kalinlik={2} />
            <span>
              {zilSorunu.ad && <b>{zilSorunu.ad}: </b>}
              {[m.sorunlar[zilSorunu.neden], hazirDonuldu ? m.hazirDonuldu : ""]
                .filter(Boolean)
                .join(" ")}
            </span>
          </>
        )}
      </div>
    </>
  );
}

function DuzeySurgusu({ duzey, onDuzey }: { duzey: number; onDuzey: (duzey: number) => void }) {
  const m = useSesMetinleri();
  const dil = useContext(DilBaglami);
  const yazi = new Intl.NumberFormat(dil, { style: "percent" }).format(duzey / EN_COK_DUZEY);
  return (
    <input
      type="range"
      className="ay-surgu"
      style={{ "--doluluk": `${(duzey / EN_COK_DUZEY) * 100}%` } as CSSProperties}
      aria-label={m.duzey}
      aria-valuetext={yazi}
      title={yazi}
      min={0}
      max={EN_COK_DUZEY}
      step={5}
      value={duzey}
      onChange={(olay) => onDuzey(olay.currentTarget.valueAsNumber)}
    />
  );
}

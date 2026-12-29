import { useCallback, useEffect, useState } from "react";
import type { Baglam } from "../baglam/dokum";
import { useBaglamMetinleri } from "../baglam/metinler";
import { ajanRengi, Olcer, PencereOlcer, useSimdi, yasi } from "../kullanim/Kullanim";
import { type Kota, kullanimDurumu } from "../kullanim/kota";
import { useKullanimMetinleri } from "../kullanim/metinler";
import { AjanLogosu } from "../ortak/AjanLogosu";
import { AJAN_ADLARI, type AjanTuru } from "../ortak/ajanlar";
import { Halka } from "../ortak/Halka";
import { Simge } from "../ortak/Simge";
import { kisaSayi } from "../ortak/sayi";
import { useSohbetMetinleri } from "../sohbet/metinler";
import { AltSayfa } from "./AltSayfa";
import { useMobilMetinleri } from "./metinler";
import { UstDugme } from "./UstDugme";
import type { Bilgisayar } from "./useBilgisayar";

/** What its CLI tells of an account is known only where that CLI can be used. */
const HAZIR = { state: { status: "ready" } } as const;

interface KullanimDugmesiProps {
  kota: Kota | undefined;
  onAc: () => void;
}

/** The fullest of an account's limits as a ring; an empty one while nothing is known. */
export function KullanimDugmesi({ kota, onAc }: KullanimDugmesiProps) {
  const { kullanim, bilinmiyor } = useKullanimMetinleri();
  const { yuzde } = useSohbetMetinleri();
  const { ana, hal } = kullanimDurumu(HAZIR, kota, Date.now());
  const dolu = hal === "yenilendi" ? null : (ana?.yuzde ?? null);
  const renk = hal === "doldu" ? "var(--err)" : hal === "yakin" ? "var(--warn)" : "var(--accent)";
  return (
    <UstDugme etiket={`${kullanim}: ${dolu === null ? bilinmiyor : yuzde(dolu)}`} onClick={onAc}>
      <span className="mbl-halka">
        <Halka yuzde={dolu ?? 0} boyut={30} kalinlik={3} renk={dolu ? renk : "transparent"} />
        {dolu !== null && <b>{dolu}</b>}
      </span>
    </UstDugme>
  );
}

interface KullanimSayfasiProps {
  bilgisayar: Bilgisayar;
  /** The chat it was opened from. */
  sohbetin?: { ajan: AjanTuru; baglam: Baglam | null };
  onKapat: () => void;
}

/** How full a chat's context is, and how much of each account's limits is used. */
export function KullanimSayfasi({ bilgisayar, sohbetin, onKapat }: KullanimSayfasiProps) {
  const m = useMobilMetinleri();
  const k = useKullanimMetinleri();
  const b = useBaglamMetinleri();
  const an = useSimdi(() => new Date());
  const { kotalar, kotalariSor, hat } = bilgisayar;
  const [soruluyor, setSoruluyor] = useState(false);
  const sor = useCallback(async () => {
    setSoruluyor(true);
    try {
      await kotalariSor();
    } catch (hata) {
      // What was last known stays, with its age below it.
      console.warn("phoenix: the usage could not be asked for", hata);
    }
    setSoruluyor(false);
  }, [kotalariSor]);
  const bagli = hat === "connected";
  useEffect(() => {
    if (bagli) {
      void sor();
    }
  }, [bagli, sor]);
  const ajanlar = [...new Set([...(sohbetin ? [sohbetin.ajan] : []), ...kotalar.keys()])];
  return (
    <AltSayfa
      baslik={k.kullanim}
      onKapat={onKapat}
      sag={
        <button
          type="button"
          className="ibtn mbl-yenile"
          aria-label={m.yenile}
          aria-busy={soruluyor}
          disabled={soruluyor || !bagli}
          onClick={() => void sor()}
        >
          <Simge ad="yenile" boyut={20} />
        </button>
      }
    >
      <div className="mbl-kullanim">
        {sohbetin && (
          <section className="mbl-grup">
            <h2>{b.baslik}</h2>
            <div className="mbl-kart">
              {sohbetin.baglam ? (
                <div className="kul-pencere" style={ajanRengi(sohbetin.ajan)}>
                  <div className="kul-pbas">
                    <span>{b.kullanilmis(sohbetin.baglam.yuzde)}</span>
                    <span className="sp" />
                    <b>
                      {kisaSayi(sohbetin.baglam.kullanilan)} / {kisaSayi(sohbetin.baglam.pencere)}
                    </b>
                  </div>
                  <Olcer yuzde={Math.min(sohbetin.baglam.yuzde, 100)} />
                </div>
              ) : (
                <p>{b.olculmedi}</p>
              )}
            </div>
          </section>
        )}
        {ajanlar.map((ajan) => {
          const durum = kullanimDurumu(HAZIR, kotalar.get(ajan), an.getTime());
          return (
            <section key={ajan} className="mbl-grup" style={ajanRengi(ajan)}>
              <h2>
                <AjanLogosu tur={ajan} boyut={18} halka="transparent" />
                {AJAN_ADLARI[ajan].ad}
              </h2>
              <div className="mbl-kart">
                {durum.pencereler.map((pencere) => (
                  <PencereOlcer key={pencere.pencere.name} durum={pencere} an={an} />
                ))}
                <p>
                  {durum.anMs === null
                    ? k.degerYok
                    : `${k.sonBilinen}: ${yasi(an.getTime() - durum.anMs, k)}`}
                </p>
              </div>
            </section>
          );
        })}
        {ajanlar.length === 0 && <p className="mbl-alt-not">{k.degerYok}</p>}
        <p className="mbl-rozet">
          <Simge ad="shield" boyut={15} />
          {m.sikiNe}
        </p>
      </div>
    </AltSayfa>
  );
}

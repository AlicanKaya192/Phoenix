import { type CSSProperties, type ReactNode, useContext, useEffect, useState } from "react";
import { DilBaglami } from "../dil/dil";
import { AjanLogosu } from "../ortak/AjanLogosu";
import { AJAN_ADLARI, type AjanTuru, AVATAR_RENGI } from "../ortak/ajanlar";
import { useOdemeli } from "../ortak/isSiniri";
import { modelAdi } from "../ortak/modelAdi";
import { kisaSayi } from "../ortak/sayi";
import type { Istemci } from "../protokol/istemci";
import { useSohbetMetinleri } from "../sohbet/metinler";
import { useYerelMetinleri } from "../yerel/metinler";
import {
  DONEMLER,
  type Donem,
  enEskiAn,
  type GunCubugu,
  type Harcama,
  kullanimOzeti,
} from "./harcama";
import { HizGorunumu } from "./hiz/HizGorunumu";
import { HIZ_DONEMLERI, type HizDonemi, hizOzeti } from "./hiz/hiz";
import { useOdaMetinleri } from "./metinler";
import { YUZEY } from "./parcalar";

/** Past this many bars the days are named by number and the amounts left out. */
const ADLI_CUBUK = 7;

/** Reads what was used once the tab is open, and again as turns end. */
export function useHarcama(
  cekirdek: Pick<Istemci, "istek">,
  acik: boolean,
  /** Changes whenever a turn ends. */
  bitenTur: number,
  simdi: () => Date,
): Harcama | null {
  const [harcama, setHarcama] = useState<Harcama | null>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: a finished turn is the reason to ask again
  useEffect(() => {
    if (!acik) {
      return;
    }
    let gecerli = true;
    const oku = async () => {
      const cevap = await cekirdek.istek({
        method: "spending_since",
        params: { from_ms: enEskiAn(simdi()).getTime() },
      });
      if (gecerli && cevap.type === "spending") {
        setHarcama({ turlar: cevap.turns, kararlar: cevap.decisions });
      }
    };
    void oku();
    return () => {
      gecerli = false;
    };
  }, [cekirdek, acik, bitenTur]);
  return harcama;
}

interface KullanimSekmesiProps {
  /** `null` until the core answers. */
  harcama: Harcama | null;
  oturumAjani: (oturum: string) => AjanTuru | null;
  simdi: Date;
  ilkGorunum?: KullanimGorunumu;
}

/** How much was used, or how quick it was. */
export type KullanimGorunumu = "token" | "hiz";

/** The control room's usage tab (v4d.py `oda_kullanim`). */
export function KullanimSekmesi({
  harcama,
  oturumAjani,
  simdi,
  ilkGorunum = "token",
}: KullanimSekmesiProps) {
  const m = useOdaMetinleri();
  const odemeli = useOdemeli();
  const dil = useContext(DilBaglami);
  const { yuzde } = useSohbetMetinleri();
  const yerel = useYerelMetinleri();
  const [gorunum, setGorunum] = useState(ilkGorunum);
  const [donem, setDonem] = useState<Donem>("bugun");
  const [hizDonemi, setHizDonemi] = useState<HizDonemi>("sonSaat");
  if (!harcama) {
    return <p className="help kul-okunuyor">{m.kullanimOkunuyor}</p>;
  }
  const hizAdlari = { sonSaat: m.hiz.sonSaat, bugun: m.donemler.bugun };
  const ust = (donemSecimi: ReactNode) => (
    <div className="kul-ust">
      <Secim
        ad={m.hiz.gorunum}
        secenekler={[
          ["token", m.token],
          ["hiz", m.hiz.hiz],
        ]}
        secili={gorunum}
        onSec={setGorunum}
      />
      <span className="sp" />
      {donemSecimi}
      <span className="faint">
        {new Intl.DateTimeFormat(dil, { dateStyle: "long" }).format(simdi)}
      </span>
    </div>
  );
  if (gorunum === "hiz") {
    return (
      <div className="kul-grid">
        {ust(
          <Secim
            ad={m.donem}
            secenekler={HIZ_DONEMLERI.map((aday) => [aday, hizAdlari[aday]])}
            secili={hizDonemi}
            onSec={setHizDonemi}
          />,
        )}
        <HizGorunumu
          ozet={hizOzeti(harcama.turlar, hizDonemi, simdi, oturumAjani)}
          donem={hizAdlari[hizDonemi].toLocaleLowerCase(dil)}
        />
      </div>
    );
  }
  const ozet = kullanimOzeti(harcama, donem, simdi, oturumAjani);
  const degisim = ozet.degisim === null ? null : Math.round(ozet.degisim);
  return (
    <div className="kul-grid">
      {ust(
        <Secim
          ad={m.donem}
          secenekler={DONEMLER.map((aday) => [aday, m.donemler[aday]])}
          secili={donem}
          onSec={setDonem}
        />,
      )}
      <section className="card kul-kart">
        <span className="faint">{m.kullanilanToken}</span>
        <b className="kul-sayi">{kisaSayi(ozet.token)}</b>
        <span className="faint">
          {degisim === null
            ? m.oncesiYok
            : degisim === 0
              ? m.ayniKadar
              : degisim < 0
                ? m.dahaAz(yuzde(-degisim))
                : m.dahaCok(yuzde(degisim))}
        </span>
      </section>
      {odemeli && (
        <section className="card kul-kart">
          <span className="faint">{m.tahminiTutar}</span>
          <span className="kul-tutar">
            <b className="kul-sayi">
              {ozet.tutar === null
                ? "—"
                : new Intl.NumberFormat(dil, { style: "currency", currency: "USD" }).format(
                    ozet.tutar,
                  )}
            </b>
            {ozet.tutar !== null && <span className="pill">{m.tahmin}</span>}
          </span>
          <span className="faint">
            {ozet.tutar === null
              ? ozet.yalnizYerel
                ? yerel.ucretsiz
                : m.fiyatYok
              : ozet.tutarEksik
                ? m.fiyatEksik
                : m.fiyatKaynagi(AJAN_ADLARI.claude.urun)}
          </span>
        </section>
      )}
      <section className={odemeli ? "card kul-kart" : "card kul-kart kul-genis"}>
        <span className="faint">{m.oturum}</span>
        <b className="kul-sayi">{ozet.oturum}</b>
        <span className="faint">{m.onayRet(ozet.onay, ozet.ret)}</span>
      </section>
      <section className="card kul-modeller" aria-label={m.modellereGore}>
        <div className="ch">
          <h2>{m.modellereGore}</h2>
          <span className="sp" />
          <span className="faint">{m.tokenBirimi}</span>
        </div>
        {ozet.modeller.length === 0 && <p className="help oda-bos">{m.kullanimYok}</p>}
        {ozet.modeller.map((pay) => (
          <div key={pay.model} className="kul-model">
            <span className="acell">
              {pay.ajan && <AjanLogosu tur={pay.ajan} boyut={24} halka={YUZEY} />}
              <span className="pcol">
                <b title={pay.model}>{modelAdi(pay.model)}</b>
                {pay.ajan && <span>{AJAN_ADLARI[pay.ajan].ad}</span>}
              </span>
            </span>
            <span className="sis-cubuk">
              <i
                className="sis-dolu"
                style={{
                  width: `${pay.yuzde}%`,
                  background: pay.ajan ? AVATAR_RENGI[pay.ajan] : undefined,
                }}
              />
            </span>
            <span className="mono r">{kisaSayi(pay.token)}</span>
            <span className="mono faint r">{yuzde(Math.round(pay.yuzde))}</span>
          </div>
        ))}
      </section>
      <section className="card kul-gunler" aria-label={m.guneGore}>
        <div className="ch">
          <h2>{m.guneGore}</h2>
          <span className="sp" />
          <span className="faint">{m.sonGunler(ozet.gunler.length)}</span>
        </div>
        <Cubuklar gunler={ozet.gunler} />
      </section>
      <span className="help kul-not">{m.kullanimNotu}</span>
    </div>
  );
}

interface SecimProps<T extends string> {
  ad: string;
  secenekler: readonly (readonly [T, string])[];
  secili: T;
  onSec: (secilen: T) => void;
}

function Secim<T extends string>({ ad, secenekler, secili, onSec }: SecimProps<T>) {
  return (
    <fieldset className="seg" aria-label={ad}>
      {secenekler.map(([secenek, metin]) => (
        <button
          key={secenek}
          type="button"
          className={secenek === secili ? "on" : undefined}
          aria-pressed={secenek === secili}
          onClick={() => onSec(secenek)}
        >
          {metin}
        </button>
      ))}
    </fieldset>
  );
}

function Cubuklar({ gunler }: { gunler: GunCubugu[] }) {
  const m = useOdaMetinleri();
  const dil = useContext(DilBaglami);
  const enCok = Math.max(1, ...gunler.map(({ token }) => token));
  const adli = gunler.length <= ADLI_CUBUK;
  const kisa = new Intl.DateTimeFormat(dil, adli ? { weekday: "short" } : { day: "numeric" });
  const uzun = new Intl.DateTimeFormat(dil, { weekday: "long", day: "numeric", month: "long" });
  return (
    <ol className="gun-cubuklari">
      {gunler.map(({ gun, token }, sira) => {
        const aciklama = `${uzun.format(gun)}: ${kisaSayi(token)} ${m.tokenBirimi}`;
        return (
          <li
            key={gun.getTime()}
            className={sira === gunler.length - 1 ? "bugun" : undefined}
            title={aciklama}
            aria-label={aciklama}
          >
            <span className="gun-yeri" aria-hidden="true">
              {adli && <span className="mono">{kisaSayi(token)}</span>}
              <i
                className={sira === gunler.length - 1 ? "gun-cubugu son" : "gun-cubugu"}
                style={{ "--oran": token / enCok } as CSSProperties}
              />
            </span>
            <span aria-hidden="true">{kisa.format(gun)}</span>
          </li>
        );
      })}
    </ol>
  );
}

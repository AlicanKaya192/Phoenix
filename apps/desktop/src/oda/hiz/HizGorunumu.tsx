import { useContext } from "react";
import { DilBaglami } from "../../dil/dil";
import { AjanLogosu } from "../../ortak/AjanLogosu";
import { AJAN_ADLARI } from "../../ortak/ajanlar";
import { modelAdi } from "../../ortak/modelAdi";
import { kisaSayiOndalikli } from "../../ortak/sayi";
import { useSohbetMetinleri } from "../../sohbet/metinler";
import { useOdaMetinleri } from "../metinler";
import { YUZEY } from "../parcalar";
import { type Degerler, type HizOzeti, OLCULER, type Olcu } from "./hiz";
import "./hiz.css";

const SANIYE_MS = 1_000;
/** The rest of a busy day is in the medians. */
const EN_COK_TUR = 50;

interface HizGorunumuProps {
  ozet: HizOzeti;
  /** The period, as it is named to the user. */
  donem: string;
}

/** How quick the models are (v5f.py `oda_hiz`): the medians, each model and the last turns. */
export function HizGorunumu({ ozet, donem }: HizGorunumuProps) {
  const m = useOdaMetinleri();
  const { hiz } = m;
  const dil = useContext(DilBaglami);
  const yaz = useOlcuYazisi();
  const saat = new Intl.DateTimeFormat(dil, { timeStyle: "medium" });
  const olcuBasliklari = OLCULER.map((olcu) => (
    <th key={olcu} scope="col">
      {hiz.kisa[olcu]}
    </th>
  ));
  const degerler = (satir: Degerler) =>
    OLCULER.map((olcu) => (
      <td key={olcu} className="mono">
        {satir[olcu] === null ? <Yok /> : yaz(olcu, satir[olcu])}
      </td>
    ));

  return (
    <>
      {OLCULER.map((olcu) => {
        const deger = ozet.medyan[olcu];
        const eksik = ozet.eksik[olcu];
        return (
          <section key={olcu} className="card kul-kart" aria-label={hiz.uzun[olcu]}>
            <span className="faint">{hiz.uzun[olcu]}</span>
            <span className="kul-tutar">
              <b className="kul-sayi">{deger === null ? "—" : yaz(olcu, deger)}</b>
              {deger !== null && <span className="pill">{hiz.medyan}</span>}
            </span>
            <span className="faint">
              {ozet.turlar.length === 0
                ? m.kullanimYok
                : eksik > 0
                  ? hiz.eksik(eksik)
                  : hiz.eksiksiz}
            </span>
          </section>
        );
      })}
      <div className="hiz-tablolar">
        <section className="card hiz-modeller" aria-label={m.modellereGore}>
          <div className="ch">
            <h2>{m.modellereGore}</h2>
            <span className="sp" />
            <span className="faint">{`${hiz.medyan} · ${donem}`}</span>
          </div>
          {ozet.modeller.length === 0 ? (
            <p className="help oda-bos">{m.kullanimYok}</p>
          ) : (
            <table className="hiz-tablo" aria-label={m.modellereGore}>
              <thead>
                <tr className="hiz-model hiz-bas">
                  <th scope="col">{hiz.model}</th>
                  {olcuBasliklari}
                  <th scope="col">{hiz.tur}</th>
                </tr>
              </thead>
              <tbody>
                {ozet.modeller.map((satir) => (
                  <tr key={satir.model} className="hiz-model">
                    <td className="acell">
                      {satir.ajan && <AjanLogosu tur={satir.ajan} boyut={24} halka={YUZEY} />}
                      <span className="pcol">
                        <b title={satir.model}>{modelAdi(satir.model)}</b>
                        {satir.ajan && <span>{AJAN_ADLARI[satir.ajan].ad}</span>}
                      </span>
                    </td>
                    {degerler(satir)}
                    <td className="mono faint">{satir.tur}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
        <section className="card hiz-turlar" aria-label={hiz.sonTurlar}>
          <div className="ch">
            <h2>{hiz.sonTurlar}</h2>
            <span className="sp" />
            <span className="faint">{hiz.turSayisi(ozet.turlar.length)}</span>
          </div>
          {ozet.turlar.length === 0 ? (
            <p className="help oda-bos">{m.kullanimYok}</p>
          ) : (
            <table className="hiz-tablo" aria-label={hiz.sonTurlar}>
              <thead>
                <tr className="hiz-tur hiz-bas">
                  <th scope="col">{hiz.saat}</th>
                  <th scope="col">{hiz.ajan}</th>
                  {olcuBasliklari}
                  <th scope="col">{m.token}</th>
                </tr>
              </thead>
              <tbody>
                {ozet.turlar.slice(0, EN_COK_TUR).map((tur, sira) => (
                  <tr
                    // Two sessions may end a turn in the same moment.
                    // biome-ignore lint/suspicious/noArrayIndexKey: see above
                    key={`${tur.oturum}-${tur.anMs}-${sira}`}
                    className="hiz-tur"
                  >
                    <td className="mono faint">{saat.format(tur.anMs)}</td>
                    <td className="acell" title={modelAdi(tur.model)}>
                      {tur.ajan && <AjanLogosu tur={tur.ajan} boyut={18} halka={YUZEY} />}
                      <span className="hiz-ad">
                        {tur.ajan ? AJAN_ADLARI[tur.ajan].ad : modelAdi(tur.model)}
                      </span>
                    </td>
                    {degerler(tur)}
                    <td className="mono faint">{kisaSayiOndalikli(tur.token)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>
      <span className="help kul-not">{hiz.not}</span>
    </>
  );
}

function Yok() {
  return <span className="hiz-yok">{useOdaMetinleri().hiz.yok}</span>;
}

function useOlcuYazisi(): (olcu: Olcu, deger: number) => string {
  const dil = useContext(DilBaglami);
  const { yuzde } = useSohbetMetinleri();
  return (olcu, deger) => {
    switch (olcu) {
      case "ilkToken":
        // Some languages end the unit with a full stop, which reads as the end of a sentence.
        return new Intl.NumberFormat(dil, {
          style: "unit",
          unit: "second",
          unitDisplay: "short",
          minimumFractionDigits: 1,
          maximumFractionDigits: 1,
        })
          .format(deger / SANIYE_MS)
          .replace(/\.$/, "");
      case "tokenSn":
        return new Intl.NumberFormat(dil, { maximumFractionDigits: 0 }).format(deger);
      case "onbellek":
        return yuzde(Math.round(deger));
    }
  };
}

import { Fragment, useContext } from "react";
import { DilBaglami } from "../dil/dil";
import { Simge } from "../ortak/Simge";
import { useSohbetMetinleri } from "../sohbet/metinler";
import { useOdaMetinleri } from "./metinler";
import type { OdaAjani } from "./odaDurumu";
import { ajanAdi, HAL_RENGI, OdaAvatari } from "./parcalar";
import { type Olcu, type Olcumler, olculer } from "./useBilgisayar";

const GB = 1024 ** 3;
const EN = 240;
const BOY = 64;
/** The line keeps this far from the graph's top and bottom. */
const PAY = 4;
const DAKIKA_SN = 60;
/** Marketing around the model in the names drivers give. */
const KART_ADI_FAZLASI =
  /\b(NVIDIA|GeForce|AMD|Radeon|Intel\(R\)|\(TM\)|Laptop GPU|Mobile|(Graphics )?Controller)\b\s*|\(R\)|\(TM\)/g;
/** As much as fits beside the bar, such as "RTX 5070 · %18". */
const SATIRA_SIGAN = 16;

function useSayilar() {
  const dil = useContext(DilBaglami);
  const { yuzde } = useSohbetMetinleri();
  const bicim = new Intl.NumberFormat(dil, { maximumFractionDigits: 1 });
  const gb = (bayt: number) => {
    const deger = bayt / GB;
    return bicim.format(deger >= 100 ? Math.round(deger) : deger);
  };
  return {
    gb,
    yuzde: (deger: number) => yuzde(Math.round(deger)),
    miktar: ({ used_bytes, total_bytes }: NonNullable<Olcu["miktar"]>) =>
      `${gb(used_bytes)} / ${gb(total_bytes)} GB`,
  };
}

function kartAdi(ad: string): string {
  return ad.replace(KART_ADI_FAZLASI, "").replace(/\s+/g, " ").trim() || ad;
}

/** The last minute of one measure, the newest at the right edge. */
function Cizgi({ degerler }: { degerler: number[] }) {
  // A minute just begun is drawn from the right, not stretched.
  const adim = EN / DAKIKA_SN;
  const noktalar = degerler.map((deger, sira) => {
    const x = EN - (degerler.length - 1 - sira) * adim;
    const y = BOY - PAY - (Math.min(100, Math.max(0, deger)) / 100) * (BOY - 2 * PAY);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const bas = noktalar[0]?.split(",")[0] ?? EN;
  return (
    <svg
      className="sis-cizgi"
      viewBox={`0 0 ${EN} ${BOY}`}
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      {/* The whole minute is there from the start, though the line has yet to fill it. */}
      <path className="sis-kilavuz" d={`M0 ${BOY / 2}H${EN}M0 ${BOY - 0.5}H${EN}`} />
      <polygon points={`${bas},${BOY} ${noktalar.join(" ")} ${EN},${BOY}`} />
      <polyline points={noktalar.join(" ")} />
    </svg>
  );
}

/** "This computer" beside the agents (ekranlar.py `srows`). */
export function BilgisayarKarti({ olcumler }: { olcumler: Olcumler }) {
  const m = useOdaMetinleri();
  const sayi = useSayilar();
  const satirlar = olculer(olcumler);
  const islemci = satirlar.find((olcu) => olcu.tur === "islemci");
  const deger = ({ miktar, yuzde }: Olcu) =>
    miktar ? sayi.miktar(miktar) : yuzde === null ? "" : sayi.yuzde(yuzde);
  const adiyla = (olcu: Olcu) =>
    [olcu.ad && kartAdi(olcu.ad), deger(olcu)].filter(Boolean).join(" · ");
  if (satirlar.length === 0) {
    return <p className="help oda-bos">{m.olculuyor}</p>;
  }
  return (
    <>
      <Cizgi degerler={islemci?.gecmis ?? []} />
      <div className="sis-satirlar">
        {satirlar.map((olcu) => {
          const sigar = adiyla(olcu).length <= SATIRA_SIGAN;
          return (
            <Fragment key={olcu.tur}>
              <div className="srm">
                <span className="faint">{m.olculer[olcu.tur]}</span>
                <span className="sis-cubuk">
                  <i className="sis-dolu" style={{ width: `${olcu.yuzde ?? 0}%` }} />
                </span>
                <span className="mono">{sigar ? adiyla(olcu) : deger(olcu)}</span>
              </div>
              {olcu.ad && !sigar && (
                <span className="sis-ad faint" title={olcu.ad}>
                  {kartAdi(olcu.ad)}
                </span>
              )}
            </Fragment>
          );
        })}
      </div>
    </>
  );
}

interface SistemSekmesiProps {
  olcumler: Olcumler;
  ajanlar: readonly OdaAjani[];
}

/** The control room's system tab (v4b.py `oda_sistem`). */
export function SistemSekmesi({ olcumler, ajanlar }: SistemSekmesiProps) {
  const m = useOdaMetinleri();
  const sayi = useSayilar();
  const son = olcumler.at(-1);
  const surecler = (son?.agents ?? []).flatMap((surec) => {
    const ajan = ajanlar.find((aday) => aday.kimlik === surec.session_id);
    return ajan ? [{ ajan, surec }] : [];
  });
  const surecSayisi = surecler.reduce((toplam, { surec }) => toplam + surec.processes, 0);
  const calisan = ajanlar.filter((ajan) => ajan.durum === "calisiyor").length;
  const olculenler = olculer(olcumler);
  return (
    <div className="sis-grid">
      {olculenler.length === 0 && <p className="help sis-tam">{m.olculuyor}</p>}
      {olculenler.map((olcu) => (
        <section key={olcu.tur} className="card sis-olcu" aria-label={m.olculer[olcu.tur]}>
          <div className="ch">
            <h2>{m.olculer[olcu.tur]}</h2>
            <span className="sp" />
            <span className="faint">{m.son60}</span>
          </div>
          <div className="sis-deger">
            <b className="sis-sayi mono">
              {olcu.miktar
                ? sayi.miktar(olcu.miktar)
                : olcu.yuzde === null
                  ? m.bilinmiyor
                  : sayi.yuzde(olcu.yuzde)}
            </b>
            <span className="faint">
              {olcu.miktar && olcu.yuzde !== null && sayi.yuzde(olcu.yuzde)}
              {olcu.tur === "islemci" && son?.cores != null && m.cekirdek(son.cores)}
              {olcu.ad && kartAdi(olcu.ad)}
            </span>
          </div>
          <Cizgi degerler={olcu.gecmis} />
        </section>
      ))}
      <section className="card sis-tam" aria-label={m.ajanSurecleri}>
        <div className="ch">
          <h2>{m.ajanSurecleri}</h2>
          <span className="faint">{m.surec(surecSayisi)}</span>
        </div>
        {surecler.length === 0 ? (
          <p className="help oda-bos">{m.surecYok}</p>
        ) : (
          <table className="sis-tablo">
            <thead>
              <tr>
                <th>{m.ajan}</th>
                <th>{m.durum}</th>
                <th>{m.olculer.islemci}</th>
                <th>{m.olculer.bellek}</th>
                <th>{m.sure}</th>
              </tr>
            </thead>
            <tbody>
              {surecler.map(({ ajan, surec }) => {
                const saniye = Math.floor(surec.running_for_ms / 1000);
                return (
                  <tr key={ajan.kimlik}>
                    <td>
                      <span className="acell">
                        <OdaAvatari ajan={ajan.ajan} ad={ajan.ad} boyut={28} />
                        <span className="pcol">
                          <b>{ajanAdi(ajan.ajan, ajan.ad)}</b>
                          <span>{[ajan.model, ajan.alt].filter(Boolean).join(" · ")}</span>
                        </span>
                      </span>
                    </td>
                    <td>
                      <span className={`st st-${HAL_RENGI[ajan.durum]}`}>
                        <i />
                        {m.haller[ajan.durum]}
                      </span>
                    </td>
                    <td className="mono">
                      {surec.cpu_percent === null ? "—" : sayi.yuzde(surec.cpu_percent)}
                    </td>
                    <td className="mono">{sayi.gb(surec.memory_bytes)} GB</td>
                    <td className="mono faint">
                      {m.gecenSure(Math.floor(saniye / DAKIKA_SN), saniye % DAKIKA_SN)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>
      {calisan > 0 && (
        <section className="card sis-tam sis-uyku">
          <Simge ad="monitor" boyut={15} />
          <b className="sis-uyku-ad">{m.uykuEngelleniyor}</b>
          <span className="faint">·</span>
          <span className="st st-ok">
            <i />
            {m.calisanAjan(calisan)}
          </span>
        </section>
      )}
    </div>
  );
}

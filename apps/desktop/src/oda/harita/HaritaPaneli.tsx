import { type ReactNode, type Ref, useEffect, useState } from "react";
import { IlerlemeCubugu } from "../../ilerleme/IlerlemeCubugu";
import { AJAN_ADLARI, type AjanTuru, AVATAR_RENGI } from "../../ortak/ajanlar";
import { IkincilDugme } from "../../ortak/Dugme";
import { Simge } from "../../ortak/Simge";
import { kisaSayiOndalikli } from "../../ortak/sayi";
import { PlanKarti } from "../../plan/PlanKarti";
import { IzinKarti } from "../../sohbet/IzinKarti";
import { useSohbetMetinleri } from "../../sohbet/metinler";
import { SirKarti } from "../../sohbet/SirKarti";
import { SoruKarti } from "../../sohbet/SoruKarti";
import { type Devir, type EkipVerisi, KULLANICI } from "../ekip";
import { useOdaMetinleri } from "../metinler";
import type { OdaAjani } from "../odaDurumu";
import { ajanAdi } from "../parcalar";
import { HalSimgesi } from "./HalSimgesi";
import type { HaritaProjesi } from "./haritaVerisi";
import { useHaritaMetinleri } from "./metinler";
import { halSayisi, kunye } from "./yazilar";

const SANIYE_MS = 1_000;
const DAKIKA_SN = 60;
const DOSYA_SAYISI = 4;

interface PanelProps {
  baslik: string;
  alt: string;
  kapatEtiketi: string;
  /** Takes the focus when the panel opens at the user's word. */
  baslikRef: Ref<HTMLHeadingElement>;
  onKapat: () => void;
  children: ReactNode;
}

function Panel({ baslik, alt, kapatEtiketi, baslikRef, onKapat, children }: PanelProps) {
  return (
    <aside className="harita-panel" aria-label={baslik}>
      <div className="pbas">
        <div className="pyazi">
          <h2 ref={baslikRef} tabIndex={-1}>
            {baslik}
          </h2>
          <div className="as">{alt}</div>
        </div>
        <button type="button" className="ibtn" aria-label={kapatEtiketi} onClick={onKapat}>
          <Simge ad="x" boyut={16} kalinlik={2} />
        </button>
      </div>
      {children}
    </aside>
  );
}

function Hal({ ajan }: { ajan: OdaAjani }) {
  const m = useHaritaMetinleri();
  return (
    <span className={`hal hal-${ajan.durum}`}>
      <HalSimgesi hal={ajan.durum} />
      {m.haller[ajan.durum]}
    </span>
  );
}

interface AjanPaneliProps extends Omit<EkipVerisi, "olayAnlari" | "onYeniOturum"> {
  ajan: OdaAjani;
  proje: string;
  sinir: number | null;
  durduruldu: boolean;
  onSurdur: () => void;
  baslikRef: Ref<HTMLHeadingElement>;
  onKapat: () => void;
}

/** One agent: what it waits for first, then what it does and what it said. */
export function AjanPaneli({
  ajan,
  proje,
  sinir,
  durduruldu,
  onSurdur,
  baslikRef,
  onKapat,
  ...ekip
}: AjanPaneliProps) {
  const m = useHaritaMetinleri();
  const oda = useOdaMetinleri();
  const { mesajlar, kartlar } = ekip.ayrinti(ajan.kimlik);
  const tur = ajan.ajan;
  const ad = ajanAdi(ajan.ajan, ajan.ad);
  return (
    <Panel
      baslik={ad}
      alt={proje}
      kapatEtiketi={m.ayrintiyiKapat}
      baslikRef={baslikRef}
      onKapat={onKapat}
    >
      <Hal ajan={ajan} />
      {ajan.oran && <IlerlemeCubugu oran={ajan.oran} genis />}
      {kartlar.map((kart) =>
        kart.tur === "izin" ? (
          <IzinKarti
            key={kart.istekKimligi}
            izin={kart}
            ajan={tur}
            etkin={false}
            onYanit={ekip.izinYanitla && ((karar) => ekip.izinYanitla?.(kart, karar) ?? BITTI)}
          />
        ) : kart.tur === "sir" ? (
          <SirKarti
            key={kart.istekKimligi}
            sir={kart}
            ajanAdi={ad}
            onYanit={ekip.sirYanitla && ((degerler) => ekip.sirYanitla?.(kart, degerler) ?? BITTI)}
          />
        ) : kart.tur === "plan" ? (
          <PlanKarti
            key={kart.istekKimligi}
            plan={kart}
            onYanit={ekip.planYanitla && ((onay) => ekip.planYanitla?.(kart, onay) ?? BITTI)}
          />
        ) : (
          <SoruKarti
            key={kart.istekKimligi}
            soru={kart}
            ajanAdi={ad}
            urun={AJAN_ADLARI[tur].ad}
            etkin={false}
            onYanit={
              ekip.soruYanitla && ((yanitlar) => ekip.soruYanitla?.(kart, yanitlar) ?? BITTI)
            }
          />
        ),
      )}
      <HalAciklamasi ajan={ajan} sinir={sinir} durduruldu={durduruldu} onSurdur={onSurdur} />
      <Kunye ajan={ajan} tur={tur} ekip={ekip} bekleyen={kartlar.length} />
      {ajan.durum === "calisiyor" && ajan.arac && (
        <>
          <h3 className="flbl">{m.suAn}</h3>
          <div className="cmd mono">
            <Simge ad={ajan.arac} boyut={14} />
            <span>{ajan.simdi}</span>
          </div>
        </>
      )}
      <SonDosyalar ajan={ajan} simdi={ekip.simdi} />
      <h3 className="flbl">{oda.sonMesajlar}</h3>
      {mesajlar.length === 0 && <p className="help">{oda.mesajsiz}</p>}
      {mesajlar.map((mesaj) => (
        <div className="imsg" key={mesaj.kimlik}>
          <b>{`${mesaj.kimden ?? oda.sen} → ${mesaj.kime ?? oda.sen}`}</b>
          <span>{mesaj.metin}</span>
        </div>
      ))}
    </Panel>
  );
}

const BITTI = Promise.resolve();

type HalAciklamasiProps = Pick<AjanPaneliProps, "ajan" | "sinir" | "durduruldu" | "onSurdur">;

/** Why the agent does not move, and the way on where there is one. */
function HalAciklamasi({ ajan, sinir, durduruldu, onSurdur }: HalAciklamasiProps) {
  const m = useHaritaMetinleri();
  const oda = useOdaMetinleri();
  if (ajan.durum === "sessiz") {
    return (
      <div className="kutu wrn">
        <p>{oda.olayYok(ajan.sessizDakika ?? 0)}</p>
      </div>
    );
  }
  if (ajan.durum === "askida" || (ajan.durum === "sirada" && durduruldu)) {
    return (
      <div className="kutu">
        <p>{m.askidaAciklama}</p>
        {durduruldu && (
          <IkincilDugme simge="play" simgeBoyutu={14} cesit="birincil" onClick={onSurdur}>
            {oda.surdur}
          </IkincilDugme>
        )}
      </div>
    );
  }
  return ajan.durum === "sirada" && sinir !== null ? (
    <div className="kutu">
      <p>{m.siradaAciklama(sinir)}</p>
    </div>
  ) : null;
}

interface KunyeProps {
  ajan: OdaAjani;
  tur: AjanTuru;
  ekip: Pick<EkipVerisi, "kenarlar" | "simdi">;
  /** The cards that wait for the user. */
  bekleyen: number;
}

function Kunye({ ajan, tur, ekip, bekleyen }: KunyeProps) {
  const m = useHaritaMetinleri();
  const oda = useOdaMetinleri();
  const { yuzde } = useSohbetMetinleri();
  const sayi = (secilenler: typeof ekip.kenarlar) =>
    secilenler.reduce((toplam, kenar) => toplam + kenar.sayi, 0);
  const gorevler = sayi(
    ekip.kenarlar.filter((kenar) => kenar.kimden === KULLANICI && kenar.kime === ajan.kimlik),
  );
  const devirler = sayi(
    ekip.kenarlar.filter(
      (kenar) =>
        kenar.tur === "devir" && (kenar.kimden === ajan.kimlik || kenar.kime === ajan.kimlik),
    ),
  );
  return (
    <dl className="bilgi">
      <div>
        <dt>{m.model}</dt>
        <dd>{[ajan.model, AJAN_ADLARI[tur].urun].filter(Boolean).join(" · ")}</dd>
      </div>
      <div>
        <dt>{oda.baglam}</dt>
        <dd>
          {ajan.baglam ? (
            <>
              <span className="cub">
                <i className="cub-dolu" style={{ width: `${Math.min(100, ajan.baglam.yuzde)}%` }} />
              </span>
              <span>{yuzde(ajan.baglam.yuzde)}</span>
            </>
          ) : (
            oda.bilinmiyor
          )}
        </dd>
      </div>
      {ajan.baglam && (
        <div>
          <dt>{oda.token}</dt>
          <dd>{kisaSayiOndalikli(ajan.baglam.kullanilan)}</dd>
        </div>
      )}
      {ajan.turBasladiMs !== null && (
        <div>
          <dt>{oda.sure}</dt>
          <dd>
            <Sure bas={ajan.turBasladiMs} simdi={ekip.simdi} />
          </dd>
        </div>
      )}
      {gorevler > 0 && (
        <div>
          <dt className="ilk-buyuk">{oda.gorev}</dt>
          <dd>{gorevler}</dd>
        </div>
      )}
      {devirler > 0 && (
        <div>
          <dt className="ilk-buyuk">{oda.devir}</dt>
          <dd>{devirler}</dd>
        </div>
      )}
      {bekleyen > 0 && (
        <div>
          <dt>{oda.onay}</dt>
          <dd className="uy">{oda.bekleyen(bekleyen)}</dd>
        </div>
      )}
    </dl>
  );
}

function SonDosyalar({ ajan, simdi }: { ajan: OdaAjani; simdi: () => Date }) {
  const m = useHaritaMetinleri();
  const oda = useOdaMetinleri();
  if (ajan.dosyalar.length === 0) {
    return null;
  }
  const an = simdi().getTime();
  return (
    <>
      <h3 className="flbl">{m.sonDosyalar}</h3>
      <ul className="zc">
        {ajan.dosyalar.slice(0, DOSYA_SAYISI).map((dosya) => {
          const dakika = Math.floor((an - dosya.anMs) / (DAKIKA_SN * SANIYE_MS));
          return (
            <li key={dosya.yol}>
              <span className="z">{dakika < 1 ? m.azOnce : m.dkOnce(dakika)}</span>
              <span>{oda.eylemler[dosya.eylem]}</span>
              <span className="h">{dosya.yol}</span>
            </li>
          );
        })}
      </ul>
    </>
  );
}

/** How long the turn has run, counted while it is shown. */
function Sure({ bas, simdi }: { bas: number; simdi: () => Date }) {
  const m = useOdaMetinleri();
  const [an, setAn] = useState(() => simdi().getTime());
  useEffect(() => {
    const sayac = setInterval(() => setAn(simdi().getTime()), SANIYE_MS);
    return () => clearInterval(sayac);
  }, [simdi]);
  const saniye = Math.max(0, Math.floor((an - bas) / SANIYE_MS));
  return <>{m.gecenSure(Math.floor(saniye / DAKIKA_SN), saniye % DAKIKA_SN)}</>;
}

interface EkipListesiProps {
  projeler: readonly HaritaProjesi[];
  devirler: readonly Devir[];
  sinir: number | null;
  baslikRef: Ref<HTMLHeadingElement>;
  onAjan: (kimlik: string) => void;
  onKapat: () => void;
}

/** All that the map draws, as lists. */
export function EkipListesi({
  projeler,
  devirler,
  sinir,
  baslikRef,
  onAjan,
  onKapat,
}: EkipListesiProps) {
  const m = useHaritaMetinleri();
  const oda = useOdaMetinleri();
  const ajanlar = projeler.flatMap((proje) => proje.ajanlar);
  const adlar = new Map(ajanlar.map((ajan) => [ajan.kimlik, ajanAdi(ajan.ajan, ajan.ad)]));
  const alt = [m.ajanSayisi(ajanlar.length), sinir === null ? null : m.ayniAnda(sinir)];
  return (
    <Panel
      baslik={oda.ekip}
      alt={alt.filter(Boolean).join(" · ")}
      kapatEtiketi={m.listeyiKapat}
      baslikRef={baslikRef}
      onKapat={onKapat}
    >
      {ajanlar.length === 0 && <p className="help">{m.bosBaslik}</p>}
      {projeler.map((proje) => {
        const onay = halSayisi(proje.ajanlar, "izin");
        return (
          <section key={proje.anahtar} aria-label={proje.ad}>
            <h3 className="grup">
              <span className="gad">{proje.ad}</span>
              <span>{m.ajanSayisi(proje.ajanlar.length)}</span>
              {onay > 0 && <span className="uy">{m.onaySayisi(onay)}</span>}
            </h3>
            <ul>
              {proje.ajanlar.map((ajan) => (
                <li key={ajan.kimlik}>
                  <button type="button" className="satir" onClick={() => onAjan(ajan.kimlik)}>
                    <i className="renk-nokta" style={{ background: AVATAR_RENGI[ajan.ajan] }} />
                    <span className="ad">
                      <b>{adlar.get(ajan.kimlik)}</b>
                      <span>{ajan.simdi}</span>
                      <span>{kunye(ajan)}</span>
                    </span>
                    <Hal ajan={ajan} />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      {devirler.length > 0 && (
        <section aria-label={oda.devirler}>
          <h3 className="grup">{oda.devirler}</h3>
          <ul className="devirler">
            {devirler.map((devir) => (
              <li key={`${devir.kimden}>${devir.kime}`}>
                <span>{`${adlar.get(devir.kimden)} → ${adlar.get(devir.kime)}`}</span>
                <span className="as">{`×${devir.sayi} · ${m.devirHalleri[devir.hal]}`}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </Panel>
  );
}

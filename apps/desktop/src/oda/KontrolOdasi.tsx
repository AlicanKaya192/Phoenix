import { type ReactNode, useId, useState } from "react";
import { IlerlemeCubugu } from "../ilerleme/IlerlemeCubugu";
import { AjanLogosu } from "../ortak/AjanLogosu";
import { AJAN_ADLARI, AVATAR_RENGI } from "../ortak/ajanlar";
import { IkincilDugme } from "../ortak/Dugme";
import { Halka } from "../ortak/Halka";
import { Simge } from "../ortak/Simge";
import { kisaSayiOndalikli } from "../ortak/sayi";
import { Pencere } from "../pencere/Pencere";
import { useSurukleme } from "../pencere/usePencere";
import { useSohbetMetinleri } from "../sohbet/metinler";
import { BilgisayarKarti, SistemSekmesi } from "./Bilgisayar";
import { DosyalarKarti } from "./dosyalar/DosyalarKarti";
import { DosyalarSekmesi } from "./dosyalar/DosyalarSekmesi";
import type { DosyaVerisi } from "./dosyalar/dosyaVerisi";
import { useDosyaMetinleri } from "./dosyalar/metinler";
import type { EkipVerisi } from "./ekip";
import { EkipSekmesi } from "./ekipOdasi/EkipSekmesi";
import { useOdaMetinleri } from "./metinler";
import type { Etkinlik, OdaAjani, OdaMesaji } from "./odaDurumu";
import { usePanoMetinleri } from "./pano/metinler";
import { ajanAdi, HAL_RENGI, OdaAvatari, Saat, YUZEY } from "./parcalar";
import type { Olcumler } from "./useBilgisayar";
import "../ortak/ortak.css";
import "./oda.css";

/** The design turns the ring to the accent colour from half the window on. */
const DOLUYOR_YUZDE = 50;

export type OdaSekmesi = "ekip" | "ajanlar" | "dosyalar" | "sistem" | "kullanim" | "pano";

interface KontrolOdasiProps {
  ilkSekme?: OdaSekmesi;
  /** The project of the chat the room was opened from. */
  proje: string | null;
  ajanlar: readonly OdaAjani[];
  mesajlar: readonly OdaMesaji[];
  etkinlikler: readonly Etkinlik[];
  ekip: EkipVerisi;
  /** What the team's tab shows beside its map: the project's room. It is given the switch. */
  ekipOdasi?: (secici: ReactNode) => ReactNode;
  /** The team's tab begins in the room; only the sample screens ask for it. */
  ilkOda?: boolean;
  /** The project's changed files, for their card and tab. */
  dosyalar: DosyaVerisi;
  /** The last minute's measurements of this computer. */
  olcumler: Olcumler;
  /** What the usage tab shows; drawn only once it is open. */
  kullanim: ReactNode;
  /** What the task board's tab shows; drawn only once it is open. */
  pano?: ReactNode;
  onSekme?: (sekme: OdaSekmesi) => void;
  /** The agent the team map opens with; only the sample screens choose one. */
  ilkSecim?: string;
  /** How many agents may work at once; `null` until the core says. */
  sinir: number | null;
  durduruldu: boolean;
  onHepsiniDurdur: () => void;
  onSurdur: () => void;
  onKapat: () => void;
}

/** The control room. The design's token graph is left out until something reports it. */
export function KontrolOdasi({
  ilkSekme = "ajanlar",
  proje,
  ajanlar,
  mesajlar,
  etkinlikler,
  ekip,
  ekipOdasi,
  ilkOda,
  dosyalar,
  olcumler,
  kullanim,
  pano,
  onSekme,
  ilkSecim,
  sinir,
  durduruldu,
  onHepsiniDurdur,
  onSurdur,
  onKapat,
}: KontrolOdasiProps) {
  const m = useOdaMetinleri();
  const surukleme = useSurukleme();
  const dosyaMetni = useDosyaMetinleri();
  const panoMetni = usePanoMetinleri();
  const [sekme, setSekme] = useState(ilkSekme);
  const sekmeyeGec = (yeni: OdaSekmesi) => {
    setSekme(yeni);
    onSekme?.(yeni);
  };
  const sekmeler: [OdaSekmesi, string][] = [
    ["ekip", m.ekip],
    ["ajanlar", m.ajanlar],
    ["dosyalar", dosyaMetni.dosyalar],
    ["sistem", m.sistem],
    ["kullanim", m.kullanim],
    ["pano", panoMetni.pano],
  ];
  const etkin = ajanlar.filter((ajan) => ajan.durum !== "bosta").length;
  const calisan = ajanlar.filter((ajan) => ajan.durum === "calisiyor").length;
  const askida = ajanlar.filter((ajan) => ajan.durum === "askida").length;
  const ozet = m.ozet(etkin, ajanlar.length - etkin);
  const pencereAcik = dosyalar.kaldirma !== null || dosyalar.birlestirme.pencere !== null;
  return (
    <Pencere yerlesim="oda">
      <main className="oda" aria-label={m.kontrolOdasi}>
        <header className="rtop" {...surukleme} inert={pencereAcik}>
          <nav className="tabs" aria-label={m.kontrolOdasi}>
            {sekmeler.map(([ad, metin]) => (
              <button
                key={ad}
                type="button"
                className={ad === sekme ? "on" : undefined}
                aria-current={ad === sekme ? "page" : undefined}
                onClick={() => sekmeyeGec(ad)}
              >
                {metin}
              </button>
            ))}
          </nav>
          {proje && <span className="faint now">{proje}</span>}
          <span className="sp" />
          <span className={durduruldu ? "live x4c-held" : "live"}>
            <i />
            {durduruldu ? m.askidaAjan(askida) : m.canliAjan(calisan)}
          </span>
          {durduruldu ? (
            <IkincilDugme simge="play" simgeBoyutu={14} ipucu={m.surdur} onClick={onSurdur}>
              {m.surdur}
            </IkincilDugme>
          ) : (
            <button
              type="button"
              className="btn2 x4c-stop"
              title={m.hepsiniDurdur}
              onClick={onHepsiniDurdur}
            >
              <Simge ad="stop" boyut={14} />
              {m.hepsiniDurdur}
            </button>
          )}
          <IkincilDugme simge="chat" cesit="birincil" ipucu={m.sohbeteDon} onClick={onKapat}>
            {m.sohbeteDon}
          </IkincilDugme>
        </header>
        {durduruldu && (
          <div className="x4c-band" role="status">
            <Simge ad="pause" boyut={15} renk="var(--warn)" />
            <b>{m.hepsiDurduruldu}</b>
            <span>{m.durdurulduAciklama(askida)}</span>
          </div>
        )}
        {sekme === "ekip" ? (
          <EkipSekmesi
            {...ekip}
            oda={ekipOdasi}
            ilkOda={ilkOda}
            ajanlar={ajanlar}
            sinir={sinir}
            durduruldu={durduruldu}
            onSurdur={onSurdur}
            ilkSecim={ilkSecim}
          />
        ) : sekme === "dosyalar" ? (
          <DosyalarSekmesi {...dosyalar} />
        ) : sekme === "sistem" ? (
          <SistemSekmesi olcumler={olcumler} ajanlar={ajanlar} />
        ) : sekme === "kullanim" ? (
          kullanim
        ) : sekme === "pano" ? (
          pano
        ) : (
          <div className="rgrid">
            <Kart
              sinif="agents"
              baslik={m.ajanlar}
              alt={sinir === null ? ozet : `${ozet} · ${m.sinir(sinir)}`}
              bos={ajanlar.length === 0 ? m.ajanYok : null}
            >
              {ajanlar.map((ajan) => (
                <AjanSatiri key={ajan.kimlik} ajan={ajan} />
              ))}
              {durduruldu && (
                <div className="help x4c-foot">
                  <Simge ad="info" boyut={13} />
                  {m.yalnizcaPhoenix}
                </div>
              )}
            </Kart>
            <Kart
              sinif="sys"
              baslik={m.bilgisayar}
              sag={<span className="faint">{m.son60}</span>}
              bos={null}
            >
              <BilgisayarKarti olcumler={olcumler} />
            </Kart>
            <Kart
              sinif="msgs"
              baslik={m.ajanlarArasi}
              bos={mesajlar.length === 0 ? m.mesajYok : null}
            >
              {mesajlar.map((mesaj) => (
                <MesajSatiri key={mesaj.kimlik} mesaj={mesaj} />
              ))}
            </Kart>
            <Kart
              sinif="feed"
              baslik={m.etkinlik}
              sag={
                <span className="live">
                  <i />
                  {m.canli}
                </span>
              }
              bos={etkinlikler.length === 0 ? m.etkinlikYok : null}
            >
              {etkinlikler.map((etkinlik) => (
                <EtkinlikSatiri key={etkinlik.kimlik} etkinlik={etkinlik} />
              ))}
            </Kart>
            <DosyalarKarti
              {...dosyalar}
              onDosya={(yol) => {
                dosyalar.onDosya(yol);
                sekmeyeGec("dosyalar");
              }}
            />
          </div>
        )}
      </main>
    </Pencere>
  );
}

interface KartProps {
  sinif: string;
  baslik: string;
  alt?: string;
  sag?: ReactNode;
  /** Said instead of the rows when there are none. */
  bos: string | null;
  children: ReactNode;
}

function Kart({ sinif, baslik, alt, sag, bos, children }: KartProps) {
  const kimlik = useId();
  return (
    <section className={`card ${sinif}`} aria-labelledby={kimlik}>
      <div className="ch">
        <h2 id={kimlik}>{baslik}</h2>
        {alt && <span className="faint">{alt}</span>}
        <span className="sp" />
        {sag}
      </div>
      {bos && <p className="help oda-bos">{bos}</p>}
      {children}
    </section>
  );
}

function AjanSatiri({ ajan }: { ajan: OdaAjani }) {
  const m = useOdaMetinleri();
  const sessiz = ajan.sessizDakika !== null;
  return (
    <div className={sessiz ? "arow x4c-stuck" : "arow"}>
      <span className="acell">
        <OdaAvatari ajan={ajan.ajan} ad={ajan.ad} boyut={28} />
        <span className="pcol">
          <b>{ajanAdi(ajan.ajan, ajan.ad)}</b>
          <span>{ajan.alt}</span>
        </span>
      </span>
      <span className="mono faint now">{ajan.model ?? m.bilinmiyor}</span>
      <span className={`st st-${HAL_RENGI[ajan.durum]}`}>
        <i />
        {m.haller[ajan.durum]}
      </span>
      <span className="acell-is">
        {ajan.sessizDakika === null ? (
          <span className="mono now">{ajan.simdi}</span>
        ) : (
          <span className="x4c-warnt">
            <Simge ad="alert" boyut={14} />
            <span>{m.olayYok(ajan.sessizDakika)}</span>
          </span>
        )}
        {ajan.oran && <IlerlemeCubugu oran={ajan.oran} genis />}
      </span>
      <BaglamHucreleri ajan={ajan} />
    </div>
  );
}

function BaglamHucreleri({ ajan }: { ajan: OdaAjani }) {
  const m = useOdaMetinleri();
  const { yuzde } = useSohbetMetinleri();
  if (!ajan.baglam) {
    return (
      <>
        <span className="ctxc mono faint">{m.bilinmiyor}</span>
        <span className="mono faint r">—</span>
      </>
    );
  }
  const renk = ajan.baglam.yuzde < DOLUYOR_YUZDE ? "var(--warn)" : "var(--accent)";
  return (
    <>
      <span className="ctxc">
        <Halka yuzde={ajan.baglam.yuzde} boyut={22} renk={renk} />
        <span className="mono">{yuzde(ajan.baglam.yuzde)}</span>
      </span>
      <span className="mono faint r">{kisaSayiOndalikli(ajan.baglam.kullanilan)}</span>
    </>
  );
}

function MesajSatiri({ mesaj }: { mesaj: OdaMesaji }) {
  const m = useOdaMetinleri();
  return (
    <div className="mrow">
      <div className="mh">
        <AjanLogosu tur={mesaj.kimden} boyut={18} halka={YUZEY} />
        <b>{AJAN_ADLARI[mesaj.kimden].ad}</b>
        <Simge ad="arrow" boyut={12} />
        <AjanLogosu tur={mesaj.kime} boyut={18} halka={YUZEY} />
        <b>{AJAN_ADLARI[mesaj.kime].ad}</b>
        <span className="tag">{m.devir}</span>
        <span className="sp" />
        <Saat anMs={mesaj.anMs} />
      </div>
      <div className="mt">{mesaj.metin}</div>
    </div>
  );
}

function EtkinlikSatiri({ etkinlik }: { etkinlik: Etkinlik }) {
  const m = useOdaMetinleri();
  const renk = etkinlik.eylem === "izinIstedi" ? "var(--accent)" : AVATAR_RENGI[etkinlik.ajan];
  return (
    <div className="frow">
      <Saat anMs={etkinlik.anMs} />
      <span className="fi">
        <Simge ad={etkinlik.simge} boyut={14} renk={renk} />
      </span>
      <span className="fmetin">
        <b>{ajanAdi(etkinlik.ajan, etkinlik.ad)}</b>{" "}
        <span className="faint">{m.eylemler[etkinlik.eylem]}</span>{" "}
        <span className="mono">{etkinlik.hedef}</span>
      </span>
    </div>
  );
}

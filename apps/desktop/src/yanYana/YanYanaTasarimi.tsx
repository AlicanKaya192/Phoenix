import type { ReactNode } from "react";
import { Kullanim } from "../kullanim/Kullanim";
import { AjanLogosu } from "../ortak/AjanLogosu";
import { Simge } from "../ortak/Simge";
import { Akis } from "../sohbet/Akis";
import { useSohbetMetinleri } from "../sohbet/metinler";
import { SohbetEkrani } from "../sohbet/SohbetEkrani";
import { UstSerit } from "../sohbet/UstSerit";
import { YazmaKutusu } from "../sohbet/YazmaKutusu";
import { Cerceve } from "../uygulama/Cerceve";
import { KenarCubugu } from "../uygulama/KenarCubugu";
import * as veri from "../uygulama/tasarimVerisi";
import { type BolmeYeri, BosBolmeCercevesi, OturumBolmesi } from "./Bolme";
import { BolmeIzgarasi } from "./BolmeIzgarasi";
import { BolmeSekmeleri } from "./BolmeSekmeleri";
import { DuzenMenusu, DuzenSecici } from "./DuzenSecici";
import { useYanYanaMetinleri } from "./metinler";
import { OturumListesi } from "./OturumListesi";
import {
  DAR_PENCERE,
  GERI,
  MAC,
  NOTLAR,
  type OrnekOturum,
  SEMA,
  SORU,
  SURUM,
  YerelCevap,
} from "./ornekVeri";
import { TasinanOturum, YanaBirakma } from "./YanaBirakma";
import { YazmaHedefi } from "./YazmaHedefi";
import { YeniOturumBolmesi } from "./YeniOturumBolmesi";
import { usePencereGenisligi, yerlesim } from "./yerlesim";
import "./ornek.css";

export type YanYanaEkrani = "gecis" | "2" | "4" | "6" | "ekle" | "yeni" | "dar";

// The sample panes answer nothing; their controls look live but do nothing.
const hicbirSey = () => {};
const hicbirSeyYapma = async () => {};

/** `null` is an empty pane. */
type Bolmeler = (OrnekOturum | null)[];

const EKRANLAR: Record<"2" | "4" | "6" | "ekle" | "yeni", { bolmeler: Bolmeler; odak: number }> = {
  "2": { bolmeler: [GERI, SEMA], odak: 1 },
  "4": { bolmeler: [GERI, SEMA, MAC, SURUM], odak: 1 },
  "6": { bolmeler: [GERI, SEMA, NOTLAR, MAC, SURUM, SORU], odak: 1 },
  ekle: { bolmeler: [GERI, SEMA, MAC, null], odak: 3 },
  yeni: { bolmeler: [GERI, null], odak: 1 },
};
const EKLENEBILIRLER = [NOTLAR, SURUM, SORU];

/** Where the design's pointer holds the dragged session. */
const TASINAN = { x: 1000, y: 602 };

/** The design's side-by-side screens with its sample data (v6e.py `yan_yana`). */
export function YanYanaTasarimi({ ekran }: { ekran: YanYanaEkrani }) {
  const genislik = usePencereGenisligi();
  if (ekran === "gecis") {
    return <GecisTasarimi />;
  }
  if (ekran === "dar") {
    return <DarTasarimi />;
  }
  const { bolmeler, odak } = EKRANLAR[ekran];
  const { kenarGizli } = yerlesim(bolmeler.length, odak, genislik);
  return (
    <Cerceve
      kenarGizli={kenarGizli}
      kenar={!kenarGizli && <Kenar bolmeler={bolmeler} odak={odak} />}
    >
      <BolmeliEkran
        bolmeler={bolmeler}
        odak={odak}
        genislik={genislik}
        menusuAcik={ekran === "ekle" ? 1 : null}
        yeni={ekran === "yeni"}
      />
    </Cerceve>
  );
}

function Kenar({ bolmeler, odak }: { bolmeler: Bolmeler; odak: number }) {
  const numaralar = new Map(
    bolmeler.flatMap((oturum, sira) => (oturum ? [[oturum.kimlik, sira + 1] as const] : [])),
  );
  return (
    <KenarCubugu
      proje={veri.PROJE}
      gruplar={veri.OTURUM_GRUPLARI}
      seciliKimlik={bolmeler[odak]?.kimlik ?? null}
      ajanOzeti={veri.AJAN_OZETI}
      telefonBagli
      kullanim={
        <Kullanim
          raporlar={veri.KULLANIM_RAPORLARI}
          kotalar={veri.KOTALAR}
          simdi={() => veri.KULLANIM_SIMDI}
        />
      }
      bolmeNumaralari={bolmeler.length > 1 ? numaralar : undefined}
    />
  );
}

function ornekAkis(oturum: OrnekOturum): ReactNode {
  return (
    <div className={oturum.yaziyor ? "yy-ornek-akis yy-ornek-yaziyor" : "yy-ornek-akis"}>
      <Akis ogeler={oturum.ogeler} izinYanitla={hicbirSeyYapma} cevapEylemleri={oturum.ek} />
      {oturum === SORU && <YerelCevap />}
    </div>
  );
}

interface BolmeliEkranProps {
  bolmeler: Bolmeler;
  odak: number;
  genislik: number;
  /** The pane whose menu is drawn open. */
  menusuAcik?: number | null;
  /** The empty pane has turned to a new session. */
  yeni?: boolean;
}

function BolmeliEkran({
  bolmeler,
  odak,
  genislik,
  menusuAcik = null,
  yeni = false,
}: BolmeliEkranProps) {
  const m = useYanYanaMetinleri();
  const sohbet = useSohbetMetinleri();
  const yer = yerlesim(bolmeler.length, odak, genislik);
  const odaktaki = bolmeler[odak] ?? null;
  const duzen = { bolmeSayisi: bolmeler.length, onSec: hicbirSey };

  const bolmeCiz = (oturum: OrnekOturum | null, sira: number) => {
    const ortak: BolmeYeri = {
      no: sira + 1,
      odakta: sira === odak,
      pay: yer.pay[yer.gorunenler.indexOf(sira)] ?? null,
      onOdak: hicbirSey,
      onKapat: hicbirSey,
    };
    if (ortak.pay === null) {
      // The application keeps what is typed in a tab's pane; the sample has nothing to keep.
      return null;
    }
    if (!oturum && yeni) {
      return (
        <BosBolmeCercevesi key="bos" {...ortak} yeni>
          <YeniOturumBolmesi
            klasor={{ ad: veri.PROJE.ad, onSec: hicbirSey }}
            onYaz={hicbirSey}
            onListe={hicbirSey}
          />
        </BosBolmeCercevesi>
      );
    }
    if (!oturum) {
      return (
        <BosBolmeCercevesi key="bos" {...ortak}>
          <OturumListesi
            oturumlar={EKLENEBILIRLER}
            odakta={false}
            aramadaCiz
            onAc={hicbirSey}
            onYeniOturum={hicbirSey}
          />
        </BosBolmeCercevesi>
      );
    }
    return (
      <OturumBolmesi
        key={oturum.kimlik}
        {...ortak}
        baslik={oturum.baslik}
        hal={oturum.hal}
        ajanlar={oturum.ajanlar}
        ajanMetni={oturum.ajanMetni}
        baglam={{ yuzde: oturum.yuzde, kullanilan: 0, pencere: 0 }}
        yazilabilir
        menuAcik={sira === menusuAcik}
        onTekBasina={hicbirSey}
        onDegistir={hicbirSey}
      >
        {ornekAkis(oturum)}
      </OturumBolmesi>
    );
  };

  const sekmeler = bolmeler.flatMap((oturum, sira) =>
    oturum && !yer.gorunenler.includes(sira)
      ? [{ kimlik: sira, no: sira + 1, baslik: oturum.baslik, hal: oturum.hal }]
      : [],
  );

  return (
    <SohbetEkrani
      ust={
        <UstSerit
          baslik={odaktaki?.baslik ?? sohbet.yeniOturum}
          dal={yer.kenarGizli ? null : (odaktaki?.dal ?? null)}
          ajanlar={odaktaki?.ajanlar ?? []}
          bas={
            yer.kenarGizli && (
              <button
                type="button"
                className="ibtn"
                aria-label={m.kenariAc}
                title={m.kenariAc}
                aria-expanded={false}
              >
                <Simge ad="panel" boyut={17} />
              </button>
            )
          }
          duzen={yer.dar ? <DuzenMenusu {...duzen} /> : <DuzenSecici {...duzen} />}
          dar={yer.dar}
        />
      }
      yazmaKutusu={
        <YazmaKutusu
          metin=""
          onMetin={hicbirSey}
          onGonder={hicbirSey}
          ipucu={sohbet.ipucu(veri.PROJE.ad)}
          yerTutucu={odaktaki ? m.yerTutucu : yeni ? undefined : m.yerTutucuBos}
          baglam={veri.BAGLAM}
          model={veri.MODEL}
          hedef={
            <YazmaHedefi
              no={odak + 1}
              baslik={odaktaki?.baslik ?? null}
              yeni={yeni}
              yazilabilir
              kisayol={yer.dar ? undefined : bolmeler.length}
            />
          }
          cip={
            yer.dar ? null : (
              <span className="chip">
                <AjanLogosu tur="claude" boyut={16} halka="var(--surface)" />
                @claude
              </span>
            )
          }
        />
      }
      izgara={
        <BolmeIzgarasi
          sutunlar={yer.sutunlar}
          sekmeler={
            sekmeler.length > 0 && (
              <BolmeSekmeleri sekmeler={sekmeler} dar={yer.dar} onSec={hicbirSey} />
            )
          }
        >
          {bolmeler.map(bolmeCiz)}
        </BolmeIzgarasi>
      }
    />
  );
}

/** A session dragged from the sidebar over the one that is open. */
function GecisTasarimi() {
  const sohbet = useSohbetMetinleri();
  return (
    <Cerceve kenar={<Kenar bolmeler={[GERI]} odak={0} />}>
      <SohbetEkrani
        ust={
          <UstSerit
            baslik={veri.BASLIK}
            dal={veri.DAL}
            ajanlar={["claude", "codex"]}
            duzen={<DuzenSecici bolmeSayisi={1} onSec={hicbirSey} />}
          />
        }
        yazmaKutusu={
          <YazmaKutusu
            metin=""
            onMetin={hicbirSey}
            onGonder={hicbirSey}
            ipucu={sohbet.ipucu(veri.PROJE.ad)}
            baglam={veri.BAGLAM}
            model={veri.MODEL}
            cip={
              <span className="chip">
                <AjanLogosu tur="codex" boyut={16} halka="var(--surface)" />
                {veri.CIP}
              </span>
            }
          />
        }
        ortu={<YanaBirakma baslik={SEMA.baslik} acikOturumVar />}
      >
        <Akis ogeler={veri.SOHBET} izinYanitla={hicbirSeyYapma} />
      </SohbetEkrani>
      <TasinanOturum baslik={SEMA.baslik} hal={SEMA.hal} ajanlar={SEMA.ajanlar} {...TASINAN} />
      <span className="yy-ornek-imlec" style={{ left: TASINAN.x, top: TASINAN.y }}>
        <Simge ad="imlec" boyut={20} />
      </span>
    </Cerceve>
  );
}

function DarTasarimi() {
  return (
    <div className="yy-ornek-sayfa">
      <h2>{DAR_PENCERE.baslik}</h2>
      <p>{DAR_PENCERE.aciklama}</p>
      <div className="yy-ornek-pencereler">
        {DAR_PENCERE.pencereler.map(({ genislik, ad, not }) => (
          <div key={genislik}>
            <div className="yy-ornek-ad">
              <b>{ad}</b>
              <span>{not}</span>
            </div>
            <div className="yy-ornek-pencere kenarsiz" style={{ width: genislik }}>
              <BolmeliEkran bolmeler={EKRANLAR["4"].bolmeler} odak={1} genislik={genislik} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

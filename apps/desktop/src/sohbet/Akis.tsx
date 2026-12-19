import { birlestir } from "../dil/dil";
import type { AjanBlogu, Devir, Izin, Oge, Parca, Sir } from "../durum/sohbet";
import { AjanAvatari } from "../ortak/Avatar";
import { AJAN_ADLARI, type AjanTuru } from "../ortak/ajanlar";
import { Simge } from "../ortak/Simge";
import type { Decision } from "../protokol/uretilen/Decision";
import { AjanDurumuKarti, hazirDegilMi } from "./AjanDurumuKarti";
import { AjanMesaji } from "./AjanMesaji";
import { AracGrubu } from "./AracGrubu";
import { aracHedefi } from "./arac";
import { SoruKarti, YanSoru } from "./Ekler";
import { Fark } from "./Fark";
import { IzinKarti } from "./IzinKarti";
import { Kim } from "./Kim";
import { useSohbetMetinleri } from "./metinler";
import { type SirDegerleri, SirKarti } from "./SirKarti";
import { TekrarKarti } from "./TekrarKarti";

type IzinYanitla = (izin: Izin, karar: Decision) => Promise<void>;
type SirYanitla = (sir: Sir, degerler: SirDegerleri) => Promise<void>;

interface AkisProps {
  ogeler: Oge[];
  /** Absent for a session that cannot be answered from, such as a read-only one. */
  izinYanitla?: IzinYanitla;
  /** Absent for a session that cannot be answered from, such as a read-only one. */
  sirYanitla?: SirYanitla;
  /** Stops the session; absent where it cannot be stopped from here. */
  oturumuDurdur?: () => void;
}

/** The newest request still waiting; only it answers the number keys. */
function etkinIzin(ogeler: Oge[]): Izin | undefined {
  return ogeler
    .flatMap((oge) => (oge.tur === "ajan" ? oge.parcalar : []))
    .filter((parca): parca is Izin => parca.tur === "izin" && parca.karar === null)
    .at(-1);
}

export function Akis({ ogeler, izinYanitla, sirYanitla, oturumuDurdur }: AkisProps) {
  const etkin = etkinIzin(ogeler);
  return (
    <>
      {ogeler.map((oge) => (
        <OgeGorunumu
          key={`${oge.tur}-${oge.kimlik}`}
          oge={oge}
          etkin={etkin}
          izinYanitla={izinYanitla}
          sirYanitla={sirYanitla}
          oturumuDurdur={oturumuDurdur}
        />
      ))}
    </>
  );
}

interface OgeGorunumuProps {
  oge: Oge;
  etkin: Izin | undefined;
  izinYanitla?: IzinYanitla;
  sirYanitla?: SirYanitla;
  oturumuDurdur?: () => void;
}

function OgeGorunumu({ oge, etkin, izinYanitla, sirYanitla, oturumuDurdur }: OgeGorunumuProps) {
  switch (oge.tur) {
    case "kullanici":
      return <div className="umsg">{oge.metin}</div>;
    case "ajan":
      return (
        <AjanBlok
          blok={oge}
          etkin={etkin}
          izinYanitla={izinYanitla}
          sirYanitla={sirYanitla}
          oturumuDurdur={oturumuDurdur}
        />
      );
    case "devir":
      return <DevirSatiri devir={oge} />;
    case "yanSoru":
      return <YanSoru yanSoru={oge} />;
  }
}

interface AjanBlokProps {
  blok: AjanBlogu;
  etkin: Izin | undefined;
  izinYanitla?: IzinYanitla;
  sirYanitla?: SirYanitla;
  oturumuDurdur?: () => void;
}

function AjanBlok({ blok, etkin, izinYanitla, sirYanitla, oturumuDurdur }: AjanBlokProps) {
  return (
    <div className="amsg">
      <Kim ajan={blok.ajan} alt={blok.alt} rol={blok.rol} />
      {blok.parcalar.map((parca, sira) => (
        <ParcaGorunumu
          // Parts never move or vanish within a block, so their place is a stable key.
          // biome-ignore lint/suspicious/noArrayIndexKey: see above
          key={sira}
          parca={parca}
          ajan={blok.ajan}
          ajanAdi={blok.rol?.ad ?? AJAN_ADLARI[blok.ajan].ad}
          etkin={parca === etkin}
          izinYanitla={izinYanitla}
          sirYanitla={sirYanitla}
          oturumuDurdur={oturumuDurdur}
        />
      ))}
    </div>
  );
}

interface ParcaGorunumuProps {
  parca: Parca;
  ajan: AjanTuru;
  /** The name the block shows: the agent's, or the role it plays. */
  ajanAdi: string;
  etkin: boolean;
  izinYanitla?: IzinYanitla;
  sirYanitla?: SirYanitla;
  oturumuDurdur?: () => void;
}

function ParcaGorunumu({
  parca,
  ajan,
  ajanAdi,
  etkin,
  izinYanitla,
  sirYanitla,
  oturumuDurdur,
}: ParcaGorunumuProps) {
  const m = useSohbetMetinleri();
  switch (parca.tur) {
    case "metin":
      return <AjanMesaji metin={parca.metin} />;
    case "araclar":
      return <AracGrubu grup={parca} />;
    case "izin":
      return (
        <IzinKarti
          izin={parca}
          ajan={ajan}
          etkin={etkin}
          onYanit={izinYanitla && ((karar) => izinYanitla(parca, karar))}
        />
      );
    case "sir":
      return (
        <SirKarti
          sir={parca}
          ajanAdi={ajanAdi}
          onYanit={sirYanitla && ((degerler) => sirYanitla(parca, degerler))}
        />
      );
    case "soru":
      return <SoruKarti soru={parca} ajanAdi={ajanAdi} urun={AJAN_ADLARI[ajan].ad} />;
    case "kuralRed":
      return (
        <div className="tline kural">
          <Simge ad="shield" boyut={14} />
          <span>{m.kuralReddetti(parca.arac)}</span>
          <span className="mono">{aracHedefi(parca.arac, parca.girdi)}</span>
        </div>
      );
    case "ajanDurumu":
      return hazirDegilMi(parca.durum) ? <AjanDurumuKarti ajan={ajan} durum={parca.durum} /> : null;
    case "fark":
      return <Fark fark={parca} />;
    case "tekrar":
      return <TekrarKarti tekrar={parca} ajan={ajan} onDurdur={oturumuDurdur} />;
  }
}

function DevirSatiri({ devir }: { devir: Devir }) {
  const m = useSohbetMetinleri();
  return (
    <div className="handoff">
      <span className="hl" />
      <AjanAvatari tur={devir.kimden} boyut={20} halka="var(--bg)" />
      <Simge ad="arrow" boyut={14} />
      <AjanAvatari tur={devir.kime} boyut={20} halka="var(--bg)" />
      <span>
        {birlestir(
          m.devir(AJAN_ADLARI[devir.kimden].ad, AJAN_ADLARI[devir.kime].ad, (ad) => <b>{ad}</b>),
        )}
      </span>
      <span className="faint">{devir.saat}</span>
      <span className="hl" />
    </div>
  );
}

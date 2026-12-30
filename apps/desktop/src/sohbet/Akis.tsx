import { type ReactNode, useContext } from "react";
import { CatalBaslangici } from "../agac/CatalBaslangici";
import { TARAYICI_ARACI, yazilaniCikar } from "../ajanTarayicisi/adim";
import { useTarayiciMetinleri } from "../ajanTarayicisi/metinler";
import { AlintiliMetin } from "../alinti/AlintiliMetin";
import { AyarTaslagiKarti } from "../ayarTaslagi/AyarTaslagiKarti";
import { SikistirmaSatiri } from "../baglam/SikistirmaSatiri";
import { BeceriOnerisiKarti } from "../beceriOnerisi/BeceriOnerisiKarti";
import { BelgeSatiri } from "../belgeler/BelgeSatiri";
import { BILGISAYAR_ARACI } from "../bilgisayar/adim";
import { useBilgisayarMetinleri } from "../bilgisayar/metinler";
import { GelenDevirKarti, GidenDevirSatiri } from "../devir/DevirSatirlari";
import { birlestir } from "../dil/dil";
import { YazilanDosyalar } from "../dosyalar/YazilanDosyalar";
import { yazilanlar } from "../dosyalar/yazilanlar";
import type {
  AjanBlogu,
  Devir,
  Ilerleme,
  Izin,
  KuralRed,
  Oge,
  Parca,
  Sir,
  Soru,
  YaridaKalan,
} from "../durum/sohbet";
import { GozlemciKarti } from "../gozlemci/GozlemciKarti";
import { HafizaSatiri } from "../hafiza/HafizaSatiri";
import { IlerlemeKarti } from "../ilerleme/IlerlemeKarti";
import { MiniUygulama } from "../ilerleme/MiniUygulama";
import { KolCevabiSatiri, KolGorevi, KolSatiri } from "../kollar/parcalar";
import { BaglantiAyraci, KopmaAyraci } from "../kopma/KopmaSatirlari";
import { SurdurulemediKarti } from "../kopma/SurdurulemediKarti";
import { YaridaKalanKarti } from "../kopma/YaridaKalanKarti";
import { TelegramdanYazan } from "../kopru/TelegramdanYazan";
import { AjanOnerisiKarti } from "../kurulumOnerisi/AjanOnerisiKarti";
import { BeceriKaynagiKarti } from "../kurulumOnerisi/BeceriKaynagiKarti";
import { AcilmayanSunucular } from "../mcp/AcilmayanSunucular";
import { OdadanMesaj } from "../oda/ekipOdasi/OdadanMesaj";
import { KartMesaji } from "../oda/pano/KartMesaji";
import { OncekiOturum } from "../onceki/OncekiOturum";
import { AjanLogosu } from "../ortak/AjanLogosu";
import { AJAN_ADLARI, type AjanTuru } from "../ortak/ajanlar";
import { Simge } from "../ortak/Simge";
import { PlanKarti } from "../plan/PlanKarti";
import { BitenAdimSatiri, OnayAyraci, OnaysizSatiri } from "../plan/PlanSatirlari";
import type { Plan } from "../plan/planDurumu";
import { KlasorDisiKarti } from "../projesiz/KlasorDisiKarti";
import type { Decision } from "../protokol/uretilen/Decision";
import { GidenResimler } from "../resim/ResimEkleri";
import { TasinanSohbetKarti } from "../tasima/TasinanSohbetKarti";
import { TELEFON_ARACI } from "../telefonIsi/adim";
import { useTelefonIsiMetinleri } from "../telefonIsi/metinler";
import { HatirlatDugmesi } from "../tetik/HatirlatDugmesi";
import { PenceredeCevapla } from "../webSayfasi/PenceredeCevapla";
import { YerelBildirim } from "../yerel/YerelBildirim";
import { AjanDurumuKarti, hazirDegilMi } from "./AjanDurumuKarti";
import { AjanMesaji } from "./AjanMesaji";
import { AracGrubu } from "./AracGrubu";
import { aracHedefi, KlasorBaglami } from "./arac";
import { YanSoru } from "./Ekler";
import { Fark } from "./Fark";
import { IzinKarti } from "./IzinKarti";
import { Kim } from "./Kim";
import { useSohbetMetinleri } from "./metinler";
import { type SirDegerleri, SirKarti } from "./SirKarti";
import { SoruKarti, type SoruYanitlari } from "./SoruKarti";
import { TekrarKarti } from "./TekrarKarti";

type IzinYanitla = (izin: Izin, karar: Decision) => Promise<void>;
type SirYanitla = (sir: Sir, degerler: SirDegerleri) => Promise<void>;
type SoruYanitla = (soru: Soru, yanitlar: SoruYanitlari) => Promise<void>;
type PlanYanitla = (plan: Plan, onay: boolean) => Promise<void>;

interface AkisProps {
  ogeler: Oge[];
  /** Absent for a session that cannot be answered from, such as a read-only one. */
  izinYanitla?: IzinYanitla;
  /** Absent for a session that cannot be answered from, such as a read-only one. */
  sirYanitla?: SirYanitla;
  /** Absent for a session that cannot be answered from, such as a read-only one. */
  soruYanitla?: SoruYanitla;
  planYanitla?: PlanYanitla;
  /** Stops the session; absent where it cannot be stopped from here. */
  oturumuDurdur?: () => void;
  /** What can be done with the last reply; drawn when an agent's block ends the chat. */
  cevapEylemleri?: ReactNode;
  /** What can be done with the reply of any other block. */
  blokEylemleri?: (blok: AjanBlogu) => ReactNode;
}

type EtkinKart = Izin | Soru | YaridaKalan;

/** The newest card still waiting for a choice; only it answers the number keys. */
function etkinKart(ogeler: Oge[]): EtkinKart | undefined {
  return ogeler
    .flatMap((oge) => (oge.tur === "ajan" ? oge.parcalar : []))
    .filter(
      (parca): parca is EtkinKart =>
        (parca.tur === "izin" && parca.karar === null) ||
        (parca.tur === "soru" && parca.kaynak === null) ||
        (parca.tur === "yaridaKalan" && parca.yeniden === null),
    )
    .at(-1);
}

/** The list of the turn that runs now. */
function surenIlerleme(ogeler: Oge[]): Ilerleme | undefined {
  return ogeler
    .flatMap((oge) => (oge.tur === "ajan" ? oge.parcalar : []))
    .filter((parca): parca is Ilerleme => parca.tur === "ilerleme" && parca.suruyor)
    .at(-1);
}

export function Akis({
  ogeler,
  izinYanitla,
  sirYanitla,
  soruYanitla,
  planYanitla,
  oturumuDurdur,
  cevapEylemleri,
  blokEylemleri,
}: AkisProps) {
  const etkin = etkinKart(ogeler);
  const suren = surenIlerleme(ogeler);
  const altina = (oge: Oge) =>
    (oge === ogeler.at(-1) && cevapEylemleri) || (oge.tur === "ajan" && blokEylemleri?.(oge));
  return (
    <>
      {ogeler.map((oge) => (
        <OgeGorunumu
          key={`${oge.tur}-${oge.kimlik}`}
          oge={oge}
          etkin={etkin}
          izinYanitla={izinYanitla}
          sirYanitla={sirYanitla}
          soruYanitla={soruYanitla}
          planYanitla={planYanitla}
          oturumuDurdur={oturumuDurdur}
          altinda={altina(oge)}
        />
      ))}
      {/* Under the last word while it goes on, so that it is always there to be seen. */}
      {suren && <IlerlemeKarti ilerleme={suren} />}
    </>
  );
}

interface OgeGorunumuProps {
  oge: Oge;
  etkin: EtkinKart | undefined;
  izinYanitla?: IzinYanitla;
  sirYanitla?: SirYanitla;
  soruYanitla?: SoruYanitla;
  planYanitla?: PlanYanitla;
  oturumuDurdur?: () => void;
  altinda?: ReactNode;
}

function OgeGorunumu({
  oge,
  etkin,
  izinYanitla,
  sirYanitla,
  soruYanitla,
  planYanitla,
  oturumuDurdur,
  altinda,
}: OgeGorunumuProps) {
  switch (oge.tur) {
    case "kullanici":
      return (
        <>
          {oge.yazan !== undefined && <TelegramdanYazan {...oge.yazan} />}
          <div className="umsg" data-seq={oge.kimlik}>
            <AlintiliMetin metin={oge.metin} />
            {oge.resimler && <GidenResimler resimler={oge.resimler} />}
          </div>
          <HatirlatDugmesi metin={oge.metin} />
        </>
      );
    case "ajan":
      return (
        <AjanBlok
          blok={oge}
          etkin={etkin}
          izinYanitla={izinYanitla}
          sirYanitla={sirYanitla}
          soruYanitla={soruYanitla}
          planYanitla={planYanitla}
          oturumuDurdur={oturumuDurdur}
          altinda={altinda}
        />
      );
    case "devir":
      return <DevirSatiri devir={oge} />;
    case "gidenDevir":
      return <GidenDevirSatiri devir={oge} />;
    case "gelenDevir":
      return oge.tasinan ? (
        <TasinanSohbetKarti devir={oge} sohbet={oge.tasinan} />
      ) : (
        <GelenDevirKarti devir={oge} />
      );
    case "kart":
      return <KartMesaji kart={oge} />;
    case "odadan":
      return <OdadanMesaj gelen={oge} />;
    case "kolGorevi":
      return <KolGorevi gorev={oge.gorev} />;
    case "kolCevabi":
      return <KolCevabiSatiri baslik={oge.baslik} />;
    case "yanSoru":
      return <YanSoru yanSoru={oge} />;
    case "catal":
      return <CatalBaslangici catal={oge} />;
    case "planOnayi":
      return <OnayAyraci onay={oge} />;
    case "kopma":
      return <KopmaAyraci kopma={oge} />;
    case "yenidenBaglandi":
      return <BaglantiAyraci baglanti={oge} />;
  }
}

interface AjanBlokProps {
  blok: AjanBlogu;
  etkin: EtkinKart | undefined;
  izinYanitla?: IzinYanitla;
  sirYanitla?: SirYanitla;
  soruYanitla?: SoruYanitla;
  planYanitla?: PlanYanitla;
  oturumuDurdur?: () => void;
  /** Drawn at the end of the block. */
  altinda?: ReactNode;
}

function AjanBlok({
  blok,
  etkin,
  izinYanitla,
  sirYanitla,
  soruYanitla,
  planYanitla,
  oturumuDurdur,
  altinda,
}: AjanBlokProps) {
  const klasor = useContext(KlasorBaglami);
  return (
    <div className="amsg">
      <Kim ajan={blok.ajan} alt={blok.alt} rol={blok.rol} kural={blok.kural} />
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
          soruYanitla={soruYanitla}
          planYanitla={planYanitla}
          oturumuDurdur={oturumuDurdur}
        />
      ))}
      <YazilanDosyalar dosyalar={yazilanlar(blok.parcalar, klasor)} />
      {altinda}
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
  soruYanitla?: SoruYanitla;
  planYanitla?: PlanYanitla;
  oturumuDurdur?: () => void;
}

function ParcaGorunumu({
  parca,
  ajan,
  ajanAdi,
  etkin,
  izinYanitla,
  sirYanitla,
  soruYanitla,
  planYanitla,
  oturumuDurdur,
}: ParcaGorunumuProps) {
  switch (parca.tur) {
    case "metin":
      return <AjanMesaji metin={parca.metin} seq={parca.seq} />;
    case "sikistirma":
      return <SikistirmaSatiri once={parca.once} sonra={parca.sonra} />;
    case "yerelBildirim":
      return <YerelBildirim bildirim={parca.bildirim} />;
    case "acilmayanSunucular":
      return <AcilmayanSunucular adlar={parca.adlar} />;
    case "ilerleme":
      return parca.suruyor ? null : <IlerlemeKarti ilerleme={parca} />;
    case "miniUygulama":
      return <MiniUygulama uygulama={parca} />;
    case "hafiza":
      return <HafizaSatiri kimlik={parca.kimlik} />;
    case "oncekiOturum":
      return <OncekiOturum cevap={parca} />;
    case "araclar":
      return <AracGrubu grup={parca} />;
    case "izin":
      return (
        <>
          <IzinKarti
            izin={parca}
            ajan={ajan}
            etkin={etkin}
            onYanit={izinYanitla && ((karar) => izinYanitla(parca, karar))}
          />
          {parca.karar === null && <PenceredeCevapla />}
        </>
      );
    case "sir":
      return (
        <>
          <SirKarti
            sir={parca}
            ajanAdi={ajanAdi}
            onYanit={sirYanitla && ((degerler) => sirYanitla(parca, degerler))}
          />
          {parca.verildi === null && <PenceredeCevapla />}
        </>
      );
    case "soru":
      return (
        <SoruKarti
          soru={parca}
          ajanAdi={ajanAdi}
          urun={AJAN_ADLARI[ajan].ad}
          etkin={etkin}
          onYanit={soruYanitla && ((yanitlar) => soruYanitla(parca, yanitlar))}
        />
      );
    case "kuralRed":
      return <KuralRedSatiri red={parca} />;
    case "klasorDisi":
      return <KlasorDisiKarti engellenen={parca} />;
    case "plan":
      return (
        <>
          <PlanKarti plan={parca} onYanit={planYanitla && ((onay) => planYanitla(parca, onay))} />
          {parca.onay === null && <PenceredeCevapla />}
        </>
      );
    case "onaysiz":
      return <OnaysizSatiri onaysiz={parca} />;
    case "yaridaKalan":
      return <YaridaKalanKarti kalan={parca} ajanAdi={ajanAdi} etkin={etkin} />;
    case "surdurulemedi":
      return <SurdurulemediKarti ajanAdi={ajanAdi} />;
    case "bitenAdim":
      return <BitenAdimSatiri biten={parca} />;
    case "ayarTaslagi":
      return (
        <>
          <AyarTaslagiKarti taslak={parca} />
          {parca.sonuc === null && !parca.eskidi && <PenceredeCevapla />}
        </>
      );
    case "belge":
      return <BelgeSatiri belge={parca} />;
    case "kol":
      return <KolSatiri kol={parca.kol} />;
    case "beceriOnerisi":
      return (
        <>
          <BeceriOnerisiKarti oneri={parca} />
          {parca.sonuc === null && <PenceredeCevapla />}
        </>
      );
    case "ajanOnerisi":
      return (
        <>
          <AjanOnerisiKarti oneri={parca} />
          {parca.sonuc === null && <PenceredeCevapla />}
        </>
      );
    case "beceriKaynagi":
      return (
        <>
          <BeceriKaynagiKarti kaynak={parca} />
          {parca.sonuc === null && <PenceredeCevapla />}
        </>
      );
    case "ajanDurumu":
      return hazirDegilMi(parca.durum) ? <AjanDurumuKarti ajan={ajan} durum={parca.durum} /> : null;
    case "fark":
      return <Fark fark={parca} />;
    case "gozlemci":
      return <GozlemciKarti soz={parca.soz} />;
    case "tekrar":
      return <TekrarKarti tekrar={parca} ajan={ajan} onDurdur={oturumuDurdur} />;
  }
}

function DevirSatiri({ devir }: { devir: Devir }) {
  const m = useSohbetMetinleri();
  return (
    <div className="handoff">
      <span className="hl" />
      <AjanLogosu tur={devir.kimden} boyut={20} halka="var(--bg)" />
      <Simge ad="arrow" boyut={14} />
      <AjanLogosu tur={devir.kime} boyut={20} halka="var(--bg)" />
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

/** A call a rule turned down, in words the user knows where there are some. */
function KuralRedSatiri({ red: { arac, girdi } }: { red: KuralRed }) {
  const m = useSohbetMetinleri();
  const adlar: Record<string, string> = {
    [TARAYICI_ARACI]: useTarayiciMetinleri().baslik,
    [BILGISAYAR_ARACI]: useBilgisayarMetinleri().baslik,
    [TELEFON_ARACI]: useTelefonIsiMetinleri().baslik,
  };
  return (
    <div className="tline kural">
      <Simge ad="shield" boyut={14} />
      <span>{m.kuralReddetti(adlar[arac] ?? arac)}</span>
      <span className="mono">{aracHedefi(arac, yazilaniCikar(arac, girdi))}</span>
    </div>
  );
}

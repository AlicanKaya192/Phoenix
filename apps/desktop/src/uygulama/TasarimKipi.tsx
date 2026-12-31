import { type ReactNode, useState } from "react";
import { AdaDurumlari } from "../ada/AdaDurumlari";
import { AdaSorTasarimi } from "../adaSor/AdaSorTasarimi";
import { AgacTasarimi } from "../agac/AgacTasarimi";
import { AjanModelMenusu } from "../ajanSecimi/AjanModelMenusu";
import { ajaninModeli, cabaAdi } from "../ajanSecimi/cabalar";
import { useSecimMetinleri } from "../ajanSecimi/metinler";
import { YeniModelBandi } from "../ajanSecimi/YeniModelBandi";
import { SohbetAktarma } from "../aktarma/SohbetAktarma";
import { AlintiTasarimi } from "../alinti/AlintiTasarimi";
import { AnaMenuTasarimi } from "../anaMenu/AnaMenuTasarimi";
import { AramaPenceresi } from "../arama/AramaPenceresi";
import { AyarlarTasarimi } from "../ayarlar/AyarlarTasarimi";
import { TaslakTasarimi } from "../ayarTaslagi/TaslakTasarimi";
import type { Baglam } from "../baglam/dokum";
import { ORNEK_BAGLAM } from "../baglam/ornekBaglam";
import { SikistirmaSatiri } from "../baglam/SikistirmaSatiri";
import { BaglantiKartlari } from "../baglanti/BaglantiKartlari";
import { useBaglantiMetinleri } from "../baglanti/metinler";
import { OneriTasarimi } from "../beceriOnerisi/OneriTasarimi";
import { YanSutun } from "../belge/YanSutun";
import { BelgeTasarimi } from "../belgeler/BelgeTasarimi";
import { AcikProgramlar } from "../bilgisayar/AcikProgramlar";
import { ornekBilgisayar } from "../bilgisayar/ornekBilgisayar";
import { CamOrnegi } from "../cam/CamOrnegi";
import { DevirBaglami, type DevirIslevleri } from "../devir/baglam";
import { CevapEylemleri } from "../devir/CevapEylemleri";
import { DevirPenceresi } from "../devir/DevirPenceresi";
import { BekleyenDevirler } from "../devir/DevirSatirlari";
import type { Oge } from "../durum/sohbet";
import { FarkGorunumu } from "../fark/FarkGorunumu";
import { FarkPaneli } from "../fark/FarkPaneli";
import {
  ORNEK_DOSYALAR,
  ORNEK_FARK,
  ORNEK_RISKLI_DOSYALAR,
  ORNEK_RISKLI_FARK,
  ORNEK_YAZILAN,
  ORNEK_YORUMLAR,
} from "../fark/ornekFark";
import { DoldurmaTasarimi } from "../girisKasasi/DoldurmaTasarimi";
import { GozlemciTasarimi } from "../gozlemci/GozlemciTasarimi";
import { GuncellemeTasarimi } from "../guncelleme/GuncellemeTasarimi";
import { ORNEK_ENGEL, ORNEK_ILERLEME } from "../ilerleme/ornekIlerleme";
import { IsaretTasarimi } from "../isaret/IsaretTasarimi";
import { KayitSorusu } from "../kayit/KayitSorusu";
import { KolTasarimi } from "../kollar/KolTasarimi";
import { PaletOrnegi } from "../komutlar/KomutOrnegi";
import { KopmaTasarimi } from "../kopma/KopmaTasarimi";
import { Kullanim } from "../kullanim/Kullanim";
import { KontrolNoktalari } from "../noktalar/KontrolNoktalari";
import { ORNEK_NOKTALAR, ORNEK_ONIZLEME, ORNEK_SECILI } from "../noktalar/ornekNoktalar";
import type { BirlestirmeVerisi } from "../oda/birlestirme/birlestirmeVerisi";
import * as kuyruk from "../oda/birlestirme/ornekBirlestirme";
import * as dosyalar from "../oda/dosyalar/ornekDosyalar";
import { EkipOdasiTasarimi } from "../oda/ekipOdasi/EkipOdasiTasarimi";
import * as harita from "../oda/harita/ornekHarita";
import { KontrolOdasi, type OdaSekmesi } from "../oda/KontrolOdasi";
import { KullanimSekmesi } from "../oda/KullanimSekmesi";
import * as oda from "../oda/ornekVeri";
import { PanoTasarimi } from "../oda/pano/PanoTasarimi";
import { ORNEK_ONCEKI, ORNEK_TIRMANIS } from "../onceki/ornekOnceki";
import { OnizlemeTasarimi } from "../onizleme/OnizlemeTasarimi";
import { AjanLogosu } from "../ortak/AjanLogosu";
import type { AjanTuru } from "../ortak/ajanlar";
import { ORNEK_PENCERE, PencereBaglami } from "../pencere/usePencere";
import { PlanTasarimi } from "../plan/PlanTasarimi";
import { usePolitikaMetinleri } from "../politika/metinler";
import { ProjesizTasarimi } from "../projesiz/ProjesizTasarimi";
import type { AgentModel } from "../protokol/uretilen/AgentModel";
import type { AgentReport } from "../protokol/uretilen/AgentReport";
import type { LocalModels } from "../protokol/uretilen/LocalModels";
import { RehberTasarimi } from "../rehber/RehberTasarimi";
import { RutinTasarimi } from "../rutin/RutinTasarimi";
import { CevapTasarimi, SesliTasarimi } from "../sesli/SesliTasarimi";
import { SormazSeridi } from "../sesli/SormazSeridi";
import { Akis } from "../sohbet/Akis";
import { EkListesi, HedefSatiri, UykuGostergesi } from "../sohbet/Ekler";
import { GonderimSecici } from "../sohbet/GonderimSecici";
import { ajanSatiri, IlkAcilis } from "../sohbet/IlkAcilis";
import { Kuyruk } from "../sohbet/Kuyruk";
import { useSohbetMetinleri } from "../sohbet/metinler";
import { SirOrnegiBaglami } from "../sohbet/SirKarti";
import { SohbetEkrani } from "../sohbet/SohbetEkrani";
import { UstSerit } from "../sohbet/UstSerit";
import { YazmaKutusu } from "../sohbet/YazmaKutusu";
import { GorevSohbeti } from "../sonra/GorevSohbeti";
import { KotaBandi } from "../sonra/KotaBekleyisi";
import { useSonraMetinleri } from "../sonra/metinler";
import * as sonra from "../sonra/ornekSonra";
import { SonrakiMesajlar } from "../sonra/SonrakiMesajlar";
import { ZamanDugmesi } from "../sonra/ZamanDugmesi";
import { TarifTasarimi } from "../tarif/TarifTasarimi";
import {
  ORNEK_ONIZLEME as ORNEK_TASIMA,
  ORNEK_TASINAN,
  UZUN_ONIZLEME,
} from "../tasima/ornekTasima";
import { TasimaPenceresi } from "../tasima/TasimaPenceresi";
import { TerminalTasarimi } from "../terminal/TerminalTasarimi";
import { VaultTasarimi } from "../vault/VaultTasarimi";
import { SekmeTasarimi } from "../webSayfasi/SekmeTasarimi";
import { SekmeKapisi } from "../webSayfasi/SekmeUygulama";
import { YanYanaTasarimi } from "../yanYana/YanYanaTasarimi";
import { useYerelMetinleri } from "../yerel/metinler";
import { yerelKart } from "../yerel/yerelKart";
import { YukseltmeTasarimi } from "../yonlendirme/YonlendirmeTasarimi";
import type { TasarimEkrani } from "./adres";
import { Cerceve } from "./Cerceve";
import { KenarCubugu } from "./KenarCubugu";
import * as veri from "./tasarimVerisi";

// The sample screens answer nothing; their controls look live but do nothing.
const hicbirSey = () => {};
const ETKISIZ_MENU = { onDegisiklikler: () => {}, onNoktalar: () => {} };

const hicbirSeyYapma = async () => {};

const SOHBET_ORNEKLERI = {
  "sohbet-onceki": ORNEK_ONCEKI,
  "sohbet-tirmanis": ORNEK_TIRMANIS,
  "sohbet-ilerleme": ORNEK_ILERLEME,
  "sohbet-mini-uygulama-engel": ORNEK_ENGEL,
};

function SohbetKenari({
  secili = veri.SECILI_OTURUM,
  rutinlerde,
}: {
  secili?: string | null;
  /** The page of the routines is open beside it. */
  rutinlerde?: boolean;
}) {
  return (
    <KenarCubugu
      proje={veri.PROJE}
      gruplar={veri.OTURUM_GRUPLARI}
      seciliKimlik={secili}
      ajanOzeti={veri.AJAN_OZETI}
      rutinlerde={rutinlerde}
      rutinBekleyen={rutinlerde ? 2 : 0}
      telefonBagli
      kullanim={
        <Kullanim
          raporlar={veri.KULLANIM_RAPORLARI}
          kotalar={veri.KOTALAR}
          yerelModel={1}
          simdi={() => veri.KULLANIM_SIMDI}
        />
      }
    />
  );
}

interface SohbetYazmaKutusuProps {
  ipucu: string;
  metin?: string;
  ekler?: ReactNode;
  baglam?: Baglam;
  baglamAcik?: boolean;
  ust?: ReactNode;
}

/** The chat with what it changed beside it. */
function FarkCercevesi({ ust, children }: { ust: ReactNode; children: ReactNode }) {
  const m = useSohbetMetinleri();
  return (
    <Cerceve kenar={<SohbetKenari />}>
      <SohbetEkrani ust={ust} yazmaKutusu={<SohbetYazmaKutusu ipucu={m.ipucu(veri.PROJE.ad)} />}>
        <Akis ogeler={veri.SOHBET} izinYanitla={hicbirSeyYapma} />
      </SohbetEkrani>
      <YanSutun
        panel={{ ad: "fark", icerik: <FarkPaneli onKapat={hicbirSey}>{children}</FarkPaneli> }}
        terminal={null}
      />
    </Cerceve>
  );
}

function SohbetYazmaKutusu({
  ipucu,
  metin = "",
  ekler,
  baglam = veri.BAGLAM,
  baglamAcik,
  ust,
}: SohbetYazmaKutusuProps) {
  return (
    <YazmaKutusu
      metin={metin}
      ekler={ekler}
      ust={ust}
      onMetin={hicbirSey}
      onGonder={hicbirSey}
      ipucu={ipucu}
      baglam={baglam}
      baglamIsleri={{
        ajan: "claude",
        acikBaslar: baglamAcik,
        onSikistir: hicbirSey,
        esik: { secili: null, onSec: hicbirSey },
      }}
      model={veri.MODEL}
      cip={
        <span className="chip">
          <AjanLogosu tur="codex" boyut={16} halka="var(--surface)" />
          {veri.CIP}
        </span>
      }
    />
  );
}

interface OdaTasarimiProps {
  durduruldu?: boolean;
  sekme?: OdaSekmesi;
  /** The dialog that asks whether to remove a worktree is open. */
  kaldirma?: boolean;
  /** The merge queue stands in the files tab. */
  kuyruk?: BirlestirmeVerisi;
  /** The usage tab shows the speed. */
  hiz?: boolean;
}

function OdaTasarimi({
  durduruldu = false,
  sekme,
  kaldirma = false,
  kuyruk: birlestirme,
  hiz = false,
}: OdaTasarimiProps) {
  const ajanlar = oda.AJANLAR.map((ajan) =>
    durduruldu && ajan.durum !== "bosta"
      ? { ...ajan, durum: "askida" as const, sessizDakika: null }
      : ajan,
  );
  return (
    <KontrolOdasi
      ilkSekme={sekme}
      ekip={oda.EKIP}
      dosyalar={
        birlestirme
          ? {
              ...dosyalar.DOSYALAR,
              birlestirme,
              worktreeler: { hata: false, deger: kuyruk.KUYRUK_WORKTREELERI },
              ajanlari: kuyruk.kuyrukAjanlari,
            }
          : sekme === "dosyalar"
            ? { ...dosyalar.DOSYALAR, kaldirma: kaldirma ? dosyalar.KALDIRMA : null }
            : dosyalar.KART_DOSYALARI
      }
      olcumler={oda.OLCUMLER}
      kullanim={
        <KullanimSekmesi
          harcama={hiz ? oda.HIZ_HARCAMASI : oda.HARCAMA}
          oturumAjani={hiz ? oda.hizinAjani : oda.harcayanAjan}
          ilkGorunum={hiz ? "hiz" : "token"}
          simdi={oda.HARCAMA_SIMDI}
        />
      }
      proje={oda.PROJE}
      ajanlar={ajanlar}
      mesajlar={oda.MESAJLAR}
      etkinlikler={oda.ETKINLIKLER}
      sinir={oda.SINIR}
      durduruldu={durduruldu}
      onHepsiniDurdur={hicbirSey}
      onSurdur={hicbirSey}
      onKapat={hicbirSey}
    />
  );
}

/** The team map with several projects at work, or with nobody at work. */
function HaritaTasarimi({ bos = false, secim }: { bos?: boolean; secim?: string }) {
  return (
    <KontrolOdasi
      ilkSekme="ekip"
      ilkSecim={secim}
      dosyalar={dosyalar.KART_DOSYALARI}
      ekip={bos ? { ...harita.HARITA_EKIBI, kenarlar: [] } : harita.HARITA_EKIBI}
      olcumler={oda.OLCUMLER}
      kullanim={
        <KullanimSekmesi
          harcama={oda.HARCAMA}
          oturumAjani={oda.harcayanAjan}
          simdi={oda.HARCAMA_SIMDI}
        />
      }
      proje={oda.PROJE}
      ajanlar={bos ? [] : harita.HARITA_AJANLARI}
      mesajlar={oda.MESAJLAR}
      etkinlikler={oda.ETKINLIKLER}
      sinir={oda.SINIR}
      durduruldu={false}
      onHepsiniDurdur={hicbirSey}
      onSurdur={hicbirSey}
      onKapat={hicbirSey}
    />
  );
}

/** A new chat asks whether it gets a note in the vault. */
function KayitSorusuTasarimi() {
  const m = useSohbetMetinleri();
  const [kayit, setKayit] = useState<boolean | null>(null);
  return (
    <Cerceve kenar={<SohbetKenari secili={null} />}>
      <SohbetEkrani
        ust={
          <UstSerit
            baslik={m.yeniOturum}
            dal={null}
            onNot={kayit ? hicbirSey : undefined}
            ajanlar={[]}
          />
        }
        yazmaKutusu={
          <SohbetYazmaKutusu
            ipucu={m.ipucu(veri.PROJE.ad)}
            ust={
              <KayitSorusu
                secili={kayit}
                bekliyor={false}
                acilacakVault="~/Phoenix/vault"
                onSec={setKayit}
              />
            }
          />
        }
      />
    </Cerceve>
  );
}

/** An "@" is being written: whom the message goes to is picked from a list. */
function SeslenmeTasarimi() {
  const m = useSohbetMetinleri();
  const [metin, setMetin] = useState("@");
  return (
    <Cerceve kenar={<SohbetKenari secili={null} />}>
      <SohbetEkrani
        ust={<UstSerit baslik={m.yeniOturum} dal={null} ajanlar={[]} />}
        yazmaKutusu={
          <YazmaKutusu
            metin={metin}
            onMetin={setMetin}
            onGonder={hicbirSey}
            ipucu={m.ipucu(veri.PROJE.ad)}
            baglam={null}
            model={veri.MODEL}
            cip={null}
            seslenme={{
              ajanlar: ["claude", "codex", "gemini"],
              yeni: false,
              onSec: (ajan) => setMetin(`@${ajan} `),
            }}
          />
        }
      />
    </Cerceve>
  );
}

/** A new session's composer; its menu opens and takes a choice, but starts nothing. */
function AjanMenusuTasarimi() {
  const m = useSohbetMetinleri();
  const secim = useSecimMetinleri();
  const politika = usePolitikaMetinleri();
  const [ajan, setAjan] = useState<AjanTuru>("claude");
  const [model, setModel] = useState<AgentModel | null>(null);
  const [caba, setCaba] = useState<string | null>(null);
  return (
    <Cerceve kenar={<SohbetKenari secili={null} />}>
      <SohbetEkrani
        ust={<UstSerit baslik={m.yeniOturum} dal={null} ajanlar={[]} />}
        yazmaKutusu={
          <YazmaKutusu
            metin=""
            onMetin={hicbirSey}
            onGonder={hicbirSey}
            ipucu={m.ipucu(veri.PROJE.ad)}
            baglam={null}
            model=""
            cip={null}
            ajanSecici={{
              etiket: model?.name ?? ajaninModeli(secim, ajan, caba),
              caba: caba && cabaAdi(secim, ajan, caba),
              menu: () => (
                <AjanModelMenusu
                  raporlar={veri.MENU_RAPORLARI}
                  secilenAjan={ajan}
                  secilenModel={model}
                  secilenCaba={caba}
                  listeler={veri.MODEL_LISTELERI}
                  onModel={(secilen, secilenModel) => {
                    setAjan(secilen);
                    setModel(secilenModel);
                    setCaba(null);
                  }}
                  onCaba={setCaba}
                  onBak={hicbirSey}
                  onListele={hicbirSey}
                  onYenidenTara={hicbirSey}
                  onHesaplar={hicbirSey}
                  yerel={{
                    modeller: veri.YEREL_MODELLER,
                    araniyor: false,
                    onAra: hicbirSey,
                    onTara: hicbirSey,
                  }}
                />
              ),
            }}
          />
        }
      >
        <IlkAcilis
          ajanlar={veri.KULLANIM_RAPORLARI.map((rapor) => ajanSatiri(rapor, m, politika))}
          onKlasorSec={hicbirSey}
        />
      </SohbetEkrani>
    </Cerceve>
  );
}

function devirBasligi(kimlik: string): string | null {
  const satirlar = veri.OTURUM_GRUPLARI.flatMap((grup) => grup.satirlar);
  return satirlar.find((satir) => satir.kimlik === kimlik)?.baslik ?? null;
}

const ORNEK_DEVIR: DevirIslevleri = {
  sonuc: (devir) => veri.DEVIR_SONUCLARI[devir.devirKimligi] ?? null,
  baslik: devirBasligi,
  onAc: hicbirSey,
  onYenidenDevret: hicbirSey,
  simdi: veri.DEVIR_SIMDI,
};

interface DevirTasarimiProps {
  ogeler: Oge[];
  /** The receiver's chat rather than the sender's. */
  alici?: boolean;
  sirada?: boolean;
  eylemler?: boolean;
}

function DevirTasarimi({
  ogeler,
  alici = false,
  sirada = false,
  eylemler = false,
}: DevirTasarimiProps) {
  const m = useSohbetMetinleri();
  return (
    <DevirBaglami value={ORNEK_DEVIR}>
      <Cerceve kenar={<SohbetKenari secili={alici ? "surum" : veri.SECILI_OTURUM} />}>
        <SohbetEkrani
          ust={
            <UstSerit
              baslik={alici ? veri.DEVIR_ALICISI : veri.BASLIK}
              dal={alici ? "release/2.1" : veri.DAL}
              ajanlar={[alici ? "codex" : "claude"]}
              onDevret={alici ? undefined : hicbirSey}
            />
          }
          yazmaKutusu={
            <YazmaKutusu
              metin=""
              onMetin={hicbirSey}
              onGonder={hicbirSey}
              ipucu={
                sirada ? m.ipucuTurSuruyor(veri.PROJE.ad, m.eylemKuyruk) : m.ipucu(veri.PROJE.ad)
              }
              yerTutucu={sirada ? m.yerTutucuKuyruk : undefined}
              baglam={alici ? { yuzde: 12, kullanilan: 24_000, pencere: 200_000 } : veri.BAGLAM}
              model={alici ? "gpt-5-codex" : veri.MODEL}
              cip={sirada ? <GonderimSecici secili="queue" onSec={hicbirSey} /> : null}
              ust={sirada ? <BekleyenDevirler isler={[veri.DEVREDILEN]} /> : null}
            />
          }
        >
          <Akis
            ogeler={ogeler}
            cevapEylemleri={
              eylemler && <CevapEylemleri onKopyala={hicbirSey} onDevret={hicbirSey} />
            }
          />
        </SohbetEkrani>
      </Cerceve>
    </DevirBaglami>
  );
}

interface BaglantiTasarimiProps {
  raporlar: AgentReport[];
  yerel?: LocalModels;
  /** Whether the sample's project and sessions are there, or it is the first run. */
  oturumVar: boolean;
}

function BaglantiTasarimi({ raporlar, yerel, oturumVar }: BaglantiTasarimiProps) {
  const m = useSohbetMetinleri();
  const baglanti = useBaglantiMetinleri();
  const yerelMetni = useYerelMetinleri();
  const politika = usePolitikaMetinleri();
  const ajanYok = raporlar.every((rapor) => rapor.state.status !== "ready");
  const projeAdi = oturumVar ? veri.PROJE.ad : m.projeSecilmedi;
  return (
    <Cerceve
      kenar={
        <KenarCubugu
          proje={oturumVar ? veri.PROJE : null}
          gruplar={oturumVar ? veri.KOPUK_GRUPLAR : []}
          seciliKimlik={null}
          ajanOzeti={ajanYok ? baglanti.hazirYok : null}
          telefonBagli={oturumVar}
          kullanim={<Kullanim raporlar={raporlar} kotalar={new Map()} />}
        />
      }
    >
      <SohbetEkrani
        ust={<UstSerit baslik={m.yeniOturum} dal={null} ajanlar={[]} />}
        yazmaKutusu={
          <YazmaKutusu
            metin=""
            onMetin={hicbirSey}
            onGonder={ajanYok ? undefined : hicbirSey}
            ipucu={ajanYok ? baglanti.ipucu(projeAdi) : m.ipucu(projeAdi)}
            yerTutucu={ajanYok ? baglanti.yerTutucu : undefined}
            baglam={null}
            model={ajanYok ? baglanti.ajanBagliDegil : veri.MODEL}
            cip={null}
            kapali={ajanYok}
          />
        }
      >
        <BaglantiKartlari
          raporlar={raporlar}
          ekKartlar={
            yerel && [
              yerelKart(
                yerel,
                { yerel: yerelMetni, sohbet: m, baglanti, politika },
                {
                  onAra: hicbirSey,
                  onTara: hicbirSey,
                  onModelSec: hicbirSey,
                  onBasla: hicbirSey,
                },
              ),
            ]
          }
          oturumVar={oturumVar}
          onGiris={hicbirSey}
          onSayfaAc={hicbirSey}
          onBasla={hicbirSey}
          onYenidenTara={hicbirSey}
          onKlasorSec={hicbirSey}
        />
      </SohbetEkrani>
    </Cerceve>
  );
}

/** Draws a screen with the design's sample data, without connecting to the core. */
export function TasarimKipi({ ekran }: { ekran: TasarimEkrani }) {
  const m = useSohbetMetinleri();

  const sonraMetni = useSonraMetinleri();
  const ust = (
    <UstSerit
      baslik={veri.BASLIK}
      menu={ETKISIZ_MENU}
      dal={veri.DAL}
      ajanlar={["claude", "codex"]}
      oran={{ biten: 4, toplam: 10 }}
    />
  );

  switch (ekran) {
    case "kontrol-odasi":
      return <OdaTasarimi durduruldu={false} />;
    case "kontrol-odasi-kullanim":
      return <OdaTasarimi sekme="kullanim" />;
    case "kontrol-odasi-hiz":
      return <OdaTasarimi sekme="kullanim" hiz />;
    case "kontrol-odasi-sistem":
      return <OdaTasarimi sekme="sistem" />;
    case "kontrol-odasi-ekip":
      return <OdaTasarimi durduruldu={false} sekme="ekip" />;
    case "kontrol-odasi-durduruldu":
      return <OdaTasarimi durduruldu={true} />;
    case "ayarlar-genel":
      return <AyarlarTasarimi ekran="genel" />;
    case "ayarlar-arama":
      return <AyarlarTasarimi ekran="arama" />;
    case "ayarlar-dil":
      return <AyarlarTasarimi ekran="dil" />;
    case "ayarlar-dil-almanca":
      return <AyarlarTasarimi ekran="dil-almanca" />;
    case "ada-durumlar":
      return <AdaDurumlari />;
    case "ada-sor":
      return <AdaSorTasarimi />;
    case "ada-isaret":
      return <IsaretTasarimi />;
    case "ada-sesli":
      return <SesliTasarimi />;
    case "ada-cevap":
      return <CevapTasarimi />;
    case "ayarlar-ada":
      return <AyarlarTasarimi ekran="ada" />;
    case "ayarlar-ada-sesli":
      return <AyarlarTasarimi ekran="ada-sesli" />;
    case "ayarlar-ada-yazi":
      return <AyarlarTasarimi ekran="ada-yazi" />;
    case "ayarlar-gorunum":
      return <AyarlarTasarimi ekran="gorunum" />;
    case "ayarlar-hesaplar":
      return <AyarlarTasarimi ekran="hesaplar" />;
    case "ayarlar-hesaplar-uyari":
      return <AyarlarTasarimi ekran="hesaplar-uyari" />;
    case "ayarlar-guvenlik":
      return <AyarlarTasarimi ekran="guvenlik" />;
    case "ayarlar-yardim":
      return <AyarlarTasarimi ekran="yardim" />;
    case "ayarlar-codex":
      return <AyarlarTasarimi ekran="codex" />;
    case "ayarlar-codex-gevsetilirken":
      return <AyarlarTasarimi ekran="codex-gevsetilirken" />;
    case "ayarlar-codex-gevsetildi":
      return <AyarlarTasarimi ekran="codex-gevsetildi" />;
    case "ayarlar-codex-hic":
      return <AyarlarTasarimi ekran="codex-hic" />;
    case "ayarlar-codex-her-yer":
      return <AyarlarTasarimi ekran="codex-her-yer" />;
    case "ayarlar-komut-kurallari":
      return <AyarlarTasarimi ekran="komut-kurallari" />;
    case "ayarlar-hakkinda":
      return <AyarlarTasarimi ekran="hakkinda" />;
    case "ayarlar-kayitli-izinler":
      return <AyarlarTasarimi ekran="kayitli-izinler" />;
    case "ayarlar-denetim":
      return <AyarlarTasarimi ekran="denetim" />;
    case "ayarlar-denetim-gevsek":
      return <AyarlarTasarimi ekran="denetim-gevsek" />;
    case "ayarlar-cam-kapali":
      return <AyarlarTasarimi ekran="cam-kapali" />;
    case "ayarlar-cam-acik":
      return <AyarlarTasarimi ekran="cam-acik" />;
    case "ayarlar-cam-uc":
      return <AyarlarTasarimi ekran="cam-uc" />;
    case "sohbet-cam-sakin":
    case "sohbet-cam-acik":
      return (
        <CamOrnegi ornek={ekran === "sohbet-cam-sakin" ? "sakin" : "zorlu"}>
          <TasarimKipi ekran="sohbet" />
        </CamOrnegi>
      );
    case "rutinler":
      return <RutinTasarimi hal="liste" kenar={<SohbetKenari secili={null} rutinlerde />} />;
    case "rutinler-uyari":
      return <RutinTasarimi hal="uyari" kenar={<SohbetKenari secili={null} rutinlerde />} />;
    case "rutin-tarifler":
      return <TarifTasarimi hal="tarifler" kenar={<SohbetKenari secili={null} rutinlerde />} />;
    case "rutin-tarif-ice-aktar":
      return <TarifTasarimi hal="ice-aktar" kenar={<SohbetKenari secili={null} rutinlerde />} />;
    case "rutin-yiginlar":
      return <TarifTasarimi hal="yiginlar" kenar={<SohbetKenari secili={null} rutinlerde />} />;
    case "rutin-yeni":
      return <RutinTasarimi hal="yeni" kenar={<SohbetKenari secili={null} rutinlerde />} />;
    case "oda-pano":
      return <PanoTasarimi />;
    case "oda-pano-silme":
      return <PanoTasarimi silme />;
    case "oda-ekip-odasi":
      return <EkipOdasiTasarimi hal="secim" />;
    case "oda-ekip-odasi-lider":
      return <EkipOdasiTasarimi hal="lider" />;
    case "oda-ekip-odasi-kapali":
      return <EkipOdasiTasarimi hal="kapali" />;
    case "oda-harita-cark":
      return <HaritaTasarimi />;
    case "oda-harita-secili":
      return <HaritaTasarimi secim={harita.HARITA_SECIMI} />;
    case "oda-harita-bos":
      return <HaritaTasarimi bos />;
    case "vault-notlar":
      return <VaultTasarimi ekran="notlar" />;
    case "vault-harita":
      return <VaultTasarimi ekran="harita" />;
    case "vault-harita-secili":
      return <VaultTasarimi ekran="harita-secili" />;
    case "vault-harita-bos":
      return <VaultTasarimi ekran="harita-bos" />;
    case "vault-kapali":
      return <VaultTasarimi ekran="kapali" />;
    case "ayarlar-komutlar":
      return <AyarlarTasarimi ekran="komutlar" />;
    case "ayarlar-komutlar-phoenix":
      return <AyarlarTasarimi ekran="komutlar-phoenix" />;
    case "ayarlar-gozlemci":
      return <AyarlarTasarimi ekran="gozlemci" />;
    case "ayarlar-gozlemci-uyari":
      return <AyarlarTasarimi ekran="gozlemci-uyari" />;
    case "sohbet-gozlemci":
      return <GozlemciTasarimi />;
    case "sohbet-alinti":
      return <AlintiTasarimi />;
    case "sohbet-is-kollari":
      return <KolTasarimi />;
    case "sohbet-belge":
      return <BelgeTasarimi />;
    case "sohbet-belge-bicim":
      return <BelgeTasarimi secili />;
    case "ayarlar-bitis-bildirimi":
      return <AyarlarTasarimi ekran="bitis-bildirimi" />;
    case "ayarlar-ajan-tarayicisi":
      return <AyarlarTasarimi ekran="ajan-tarayicisi" />;
    case "ayarlar-ajan-tarayicisi-uyari":
      return <AyarlarTasarimi ekran="ajan-tarayicisi-uyari" />;
    case "ayarlar-giris-kasasi":
      return <AyarlarTasarimi ekran="giris-kasasi" />;
    case "ayarlar-giris-kasasi-uyari":
      return <AyarlarTasarimi ekran="giris-kasasi-uyari" />;
    case "sohbet-doldurma-izni":
      return <DoldurmaTasarimi />;
    case "ayarlar-kapsayici":
      return <AyarlarTasarimi ekran="kapsayici" />;
    case "ayarlar-kapsayici-yok":
      return <AyarlarTasarimi ekran="kapsayici-yok" />;
    case "ayarlar-yerel-api":
      return <AyarlarTasarimi ekran="yerel-api" />;
    case "ayarlar-yerel-api-uyari":
      return <AyarlarTasarimi ekran="yerel-api-uyari" />;
    case "ayarlar-telefon":
      return <AyarlarTasarimi ekran="telefon" />;
    case "ayarlar-telefon-kod":
      return <AyarlarTasarimi ekran="telefon-kod" />;
    case "ayarlar-telefon-dogrula":
      return <AyarlarTasarimi ekran="telefon-dogrula" />;
    case "ayarlar-kopru":
      return <AyarlarTasarimi ekran="kopru" />;
    case "ayarlar-kopru-uyari":
      return <AyarlarTasarimi ekran="kopru-uyari" />;
    case "ayarlar-web-sayfasi":
      return <AyarlarTasarimi ekran="web-sayfasi" />;
    case "ayarlar-web-sayfasi-uyari":
      return <AyarlarTasarimi ekran="web-sayfasi-uyari" />;
    case "sekme-disarida":
      return <SekmeKapisi hal="disarida" />;
    case "sekme-izin":
      return <SekmeTasarimi />;
    case "ayarlar-komutlar-duzenle":
      return <AyarlarTasarimi ekran="komutlar-duzenle" />;
    case "ayarlar-vault":
      return <AyarlarTasarimi ekran="vault" />;
    case "ayarlar-vault-cop":
      return <AyarlarTasarimi ekran="vault-cop" />;
    case "ayarlar-vault-obsidian":
      return <AyarlarTasarimi ekran="vault-obsidian" />;
    case "ayarlar-ajanlar":
      return <AyarlarTasarimi ekran="ajanlar" />;
    case "ayarlar-roller":
      return <AyarlarTasarimi ekran="roller" />;
    case "ayarlar-kurallar":
      return <AyarlarTasarimi ekran="kurallar" />;
    case "rehber":
      return <RehberTasarimi />;
    case "guncelleme-serit":
    case "guncelleme-bekliyor":
    case "guncelleme-olmadi":
    case "guncelleme-iniyor":
    case "guncelleme-ajanlar":
    case "guncelleme-kuruluyor":
      return (
        <GuncellemeTasarimi ekran={ekran}>
          <TasarimKipi ekran="sohbet" />
        </GuncellemeTasarimi>
      );
    case "ayarlar-kurallar-dosyadan":
      return <AyarlarTasarimi ekran="kurallar-dosyadan" />;
    case "ayarlar-hafiza":
      return <AyarlarTasarimi ekran="hafiza" />;
    case "ayarlar-hafiza-denetim":
      return <AyarlarTasarimi ekran="hafiza-denetim" />;
    case "ayarlar-hafiza-uyari":
      return <AyarlarTasarimi ekran="hafiza-uyari" />;
    case "kontrol-odasi-dosyalar":
      return <OdaTasarimi sekme="dosyalar" />;
    case "kontrol-odasi-worktree-kaldir":
      return <OdaTasarimi sekme="dosyalar" kaldirma />;
    case "oda-kuyruk-kapali":
      return <OdaTasarimi sekme="dosyalar" kuyruk={kuyruk.KUYRUK_KAPALI} />;
    case "oda-kuyruk-bolme":
      return <OdaTasarimi sekme="dosyalar" kuyruk={kuyruk.KUYRUK_BOLUNUYOR} />;
    case "oda-kuyruk-onay":
      return <OdaTasarimi sekme="dosyalar" kuyruk={kuyruk.KUYRUK_ONAY} />;
    case "sohbet":
    case "pencere-menusu":
      return (
        <Cerceve kenar={<SohbetKenari />} menuAcik={ekran === "pencere-menusu"}>
          <SohbetEkrani
            ust={ust}
            yazmaKutusu={<SohbetYazmaKutusu ipucu={m.ipucu(veri.PROJE.ad)} />}
          >
            <Akis ogeler={veri.SOHBET} izinYanitla={hicbirSeyYapma} />
          </SohbetEkrani>
        </Cerceve>
      );
    case "sohbet-fark":
      return (
        <FarkCercevesi ust={ust}>
          <FarkGorunumu
            dosyalar={ORNEK_DOSYALAR}
            secili={ORNEK_DOSYALAR[0].path}
            onSec={hicbirSey}
            fark={ORNEK_FARK}
            ajan="codex"
            yorumlar={ORNEK_YORUMLAR}
            ilkYer={ORNEK_YAZILAN}
            onYorum={hicbirSey}
            onGonder={hicbirSey}
            saat={(ms) => new Date(ms).toLocaleTimeString("tr", { timeStyle: "short" })}
          />
        </FarkCercevesi>
      );
    case "sohbet-fark-riskli":
      return (
        <FarkCercevesi ust={ust}>
          <FarkGorunumu
            dosyalar={ORNEK_RISKLI_DOSYALAR}
            secili={ORNEK_RISKLI_DOSYALAR[0].path}
            onSec={hicbirSey}
            fark={ORNEK_RISKLI_FARK}
            ajan="codex"
            yorumlar={[]}
            ilkRisk={41}
            saat={String}
          />
        </FarkCercevesi>
      );
    case "sohbet-noktalar":
      return (
        <Cerceve kenar={<SohbetKenari />}>
          <SohbetEkrani
            ust={ust}
            yazmaKutusu={<SohbetYazmaKutusu ipucu={m.ipucu(veri.PROJE.ad)} />}
          >
            <Akis ogeler={veri.SOHBET} izinYanitla={hicbirSeyYapma} />
          </SohbetEkrani>
          <KontrolNoktalari
            noktalar={ORNEK_NOKTALAR}
            secili={ORNEK_SECILI}
            onSec={hicbirSey}
            onizleme={ORNEK_ONIZLEME}
            onGeriYukle={hicbirSey}
            onKapat={hicbirSey}
            simdi={veri.KULLANIM_SIMDI}
          />
        </Cerceve>
      );
    case "sohbet-onizleme":
    case "sohbet-onizleme-dis":
      return (
        <Cerceve kenar={<SohbetKenari />}>
          <SohbetEkrani
            ust={ust}
            yazmaKutusu={<SohbetYazmaKutusu ipucu={m.ipucu(veri.PROJE.ad)} />}
          >
            <Akis ogeler={veri.SOHBET} izinYanitla={hicbirSeyYapma} />
          </SohbetEkrani>
          <OnizlemeTasarimi dis={ekran === "sohbet-onizleme-dis"} />
        </Cerceve>
      );
    case "sohbet-terminal":
    case "sohbet-terminal-kapat":
      return (
        <Cerceve kenar={<SohbetKenari />}>
          <SohbetEkrani
            ust={ust}
            yazmaKutusu={<SohbetYazmaKutusu ipucu={m.ipucu(veri.PROJE.ad)} />}
          >
            <Akis ogeler={veri.SOHBET} izinYanitla={hicbirSeyYapma} />
          </SohbetEkrani>
          <YanSutun
            panel={null}
            terminal={<TerminalTasarimi kapat={ekran === "sohbet-terminal-kapat"} />}
          />
        </Cerceve>
      );
    case "ilk-acilis":
      return (
        <Cerceve
          kenar={
            <KenarCubugu
              proje={null}
              gruplar={[]}
              seciliKimlik={null}
              ajanOzeti={veri.ILK_ACILIS_AJAN_OZETI}
              telefonBagli={false}
            />
          }
        >
          <SohbetEkrani
            ust={<UstSerit baslik={m.yeniOturum} dal={null} ajanlar={[]} />}
            yazmaKutusu={
              <YazmaKutusu
                metin=""
                onMetin={hicbirSey}
                onGonder={hicbirSey}
                ipucu={m.ipucu(m.projeSecilmedi)}
                baglam={veri.BAGLAM}
                model={veri.MODEL}
                cip={null}
              />
            }
          >
            <IlkAcilis
              ajanlar={veri.ILK_ACILIS_AJANLARI.map((ajan) => ({
                ...ajan,
                terminalDugmesi: ajan.ad === veri.GIRIS_BEKLEYEN ? m.terminaliAc : null,
              }))}
              onKlasorSec={hicbirSey}
            />
          </SohbetEkrani>
        </Cerceve>
      );
    case "baglanti-kartlari":
      return (
        <BaglantiTasarimi
          raporlar={veri.BAGLANTI_RAPORLARI}
          yerel={veri.YEREL_BULUNAMADI}
          oturumVar={false}
        />
      );
    case "baglanti-koptu":
      return (
        <BaglantiTasarimi
          raporlar={veri.KOPUK_RAPORLARI}
          yerel={veri.YEREL_BULUNAMADI}
          oturumVar={true}
        />
      );
    case "baglanti-durumlari":
      return <BaglantiTasarimi raporlar={veri.KALAN_DURUMLAR} oturumVar={true} />;
    case "ajan-menusu":
      return <AjanMenusuTasarimi />;
    case "pencere-kaplamis":
      return (
        <PencereBaglami value={{ ...ORNEK_PENCERE, kaplamis: true }}>
          <TasarimKipi ekran="sohbet" />
        </PencereBaglami>
      );
    case "pencere-odak-disi":
      return (
        <PencereBaglami value={{ ...ORNEK_PENCERE, odakta: false }}>
          <TasarimKipi ekran="sohbet" />
        </PencereBaglami>
      );
    case "ice-aktarma":
      return (
        <>
          <TasarimKipi ekran="sohbet" />
          <SohbetAktarma
            girdiler={veri.SOHBET_AKTARMA}
            simdi={veri.SOHBET_AKTARMA_SIMDI}
            ilkSecim={veri.SOHBET_AKTARMA_SECILI}
            onAktar={async () => 0}
            onDosyadanAktar={async () => 0}
            klasorSec={async () => "~/Downloads/export"}
            onDosyaOku={async () => veri.DISA_AKTARIM}
            onKapat={hicbirSey}
          />
        </>
      );
    case "arama":
      return (
        <>
          <TasarimKipi ekran="sohbet" />
          <AramaPenceresi
            {...veri.ARAMA}
            onSorgu={hicbirSey}
            onSecili={hicbirSey}
            onYalnizProje={hicbirSey}
            onAjan={hicbirSey}
            onAc={hicbirSey}
            onKapat={hicbirSey}
          />
        </>
      );
    case "kuyruk":
      return (
        <Cerceve kenar={<SohbetKenari />}>
          <SohbetEkrani
            ust={ust}
            ustAlt={<HedefSatiri hedef={veri.HEDEF} />}
            yazmaKutusu={
              <YazmaKutusu
                metin=""
                onMetin={hicbirSey}
                onGonder={hicbirSey}
                ipucu={m.ipucuTurSuruyor(veri.PROJE.ad, m.eylemKuyruk)}
                yerTutucu={m.yerTutucuKuyruk}
                baglam={veri.BAGLAM}
                model={veri.MODEL}
                cip={<GonderimSecici secili="queue" onSec={hicbirSey} />}
                onDurdur={hicbirSey}
                ust={
                  <Kuyruk
                    mesajlar={veri.KUYRUK}
                    onSimdi={hicbirSey}
                    duzenleme={{ onDuzenle: hicbirSey, onKaldir: hicbirSey }}
                  />
                }
              />
            }
          >
            <Akis ogeler={veri.KUYRUK_SOHBETI} />
          </SohbetEkrani>
        </Cerceve>
      );
    case "sohbet-saatli":
      return (
        <Cerceve kenar={<SohbetKenari />}>
          <SohbetEkrani
            ust={ust}
            yazmaKutusu={
              <YazmaKutusu
                metin="Sabah testleri yeniden çalıştır ve sonucu özetle"
                onMetin={hicbirSey}
                onGonder={hicbirSey}
                ipucu={sonraMetni.ipucu(veri.PROJE.ad)}
                baglam={veri.BAGLAM}
                model={veri.MODEL}
                cip={
                  <ZamanDugmesi
                    secili={sonra.ORNEK_ZAMAN}
                    onSec={hicbirSey}
                    yenilenmeMs={sonra.ORNEK_KOTA.resets_at_ms}
                    engel={null}
                    simdi={() => sonra.ORNEK_SIMDI}
                  />
                }
                ust={
                  <SonrakiMesajlar
                    mesajlar={sonra.ORNEK_SONRAKILER}
                    onIste={async () => null}
                    simdi={() => sonra.ORNEK_SIMDI}
                  />
                }
              />
            }
          >
            <Akis ogeler={sonra.SAATLI_SOHBET} />
          </SohbetEkrani>
        </Cerceve>
      );
    case "sohbet-seslenme":
      return <SeslenmeTasarimi />;
    case "sohbet-yeni-model":
      return (
        <Cerceve kenar={<SohbetKenari secili={null} />}>
          <SohbetEkrani
            ust={ust}
            ustAlt={
              <YeniModelBandi
                haberler={[
                  { ajan: "claude", eski: "Opus 5.5", yeni: "Opus 5.6", yeniSurum: true },
                  { ajan: "codex", eski: "GPT-5.6-Luna", yeni: "GPT-6-Luna", yeniSurum: true },
                  {
                    ajan: "gemini",
                    eski: "Gemini Hydrogen",
                    yeni: "Gemini Helium",
                    yeniSurum: false,
                  },
                ]}
                onKapat={hicbirSey}
              />
            }
            yazmaKutusu={<SohbetYazmaKutusu ipucu={m.ipucu(veri.PROJE.ad)} />}
          >
            <Akis ogeler={veri.AJAN_DURUMLARI.slice(0, 1)} />
          </SohbetEkrani>
        </Cerceve>
      );
    case "sohbet-kota":
      return (
        <Cerceve kenar={<SohbetKenari secili={null} />}>
          <SohbetEkrani
            ust={
              <UstSerit
                baslik={sonra.ORNEK_BEKLEYEN.name}
                menu={ETKISIZ_MENU}
                dal={sonra.ORNEK_BEKLEYEN.branch}
                ajanlar={["claude"]}
              />
            }
            ustAlt={
              <KotaBandi
                calistirma={sonra.ORNEK_BEKLEYEN}
                quota={sonra.ORNEK_KOTA}
                ajan="claude"
                otekiler={[{ ajan: "codex", yuzde: null }]}
                simdi={sonra.ORNEK_SIMDI}
              />
            }
            yazmaKutusu={
              <YazmaKutusu
                metin=""
                onMetin={hicbirSey}
                onGonder={hicbirSey}
                ipucu={veri.PROJE.ad}
                baglam={veri.BAGLAM}
                model={veri.MODEL}
                cip={null}
              />
            }
          >
            <GorevSohbeti
              calistirma={sonra.ORNEK_BEKLEYEN}
              ajan="claude"
              simdi={sonra.ORNEK_SIMDI}
              onIste={async () => null}
            >
              <Akis ogeler={sonra.BEKLEYEN_SOHBET} />
            </GorevSohbeti>
          </SohbetEkrani>
        </Cerceve>
      );
    case "uyarilar":
      return (
        <Cerceve kenar={<SohbetKenari />}>
          <SohbetEkrani
            ust={
              <UstSerit
                baslik={veri.BASLIK}
                menu={ETKISIZ_MENU}
                dal={veri.DAL}
                ajanlar={["claude", "codex"]}
                ek={<UykuGostergesi />}
              />
            }
            yazmaKutusu={<SohbetYazmaKutusu ipucu={m.ipucu(veri.PROJE.ad)} />}
          >
            <Akis ogeler={veri.UYARILAR} izinYanitla={hicbirSeyYapma} oturumuDurdur={hicbirSey} />
          </SohbetEkrani>
        </Cerceve>
      );
    case "soru-sir":
      return (
        <Cerceve kenar={<SohbetKenari />}>
          <SohbetEkrani
            ust={ust}
            yazmaKutusu={
              <SohbetYazmaKutusu
                ipucu={m.ipucu(veri.PROJE.ad)}
                metin={veri.SORU_SIR_YAZILAN}
                ekler={<EkListesi ekler={veri.SORU_SIR_EKLERI} />}
              />
            }
          >
            <SirOrnegiBaglami value={veri.SIR_ORNEGI}>
              <Akis
                ogeler={veri.SORU_SIR}
                sirYanitla={hicbirSeyYapma}
                soruYanitla={hicbirSeyYapma}
              />
            </SirOrnegiBaglami>
          </SohbetEkrani>
        </Cerceve>
      );
    case "devir-eylem":
      return <DevirTasarimi ogeler={veri.DEVIR_SOHBETI} eylemler />;
    case "devir-penceresi":
      return (
        <>
          <TasarimKipi ekran="devir-eylem" />
          <DevirPenceresi
            proje={veri.PROJE.ad}
            gonderen="claude"
            cevap={veri.DEVIR_CEVABI}
            alicilar={veri.DEVIR_ALICILARI}
            yeniAjanlar={["codex", "claude"]}
            gonderilemedi={false}
            onDevret={hicbirSey}
            onKapat={hicbirSey}
            ilkNot={veri.DEVIR_NOTU}
          />
        </>
      );
    case "sohbet-tasi":
    case "sohbet-tasi-metin": {
      const metin = ekran === "sohbet-tasi-metin";
      return (
        <>
          <TasarimKipi ekran="sohbet" />
          <TasimaPenceresi
            hedef="codex"
            durum={{ tur: "hazir", onizleme: metin ? UZUN_ONIZLEME : ORNEK_TASIMA }}
            ilkAcik={metin}
            onTasi={hicbirSey}
            onKapat={hicbirSey}
          />
        </>
      );
    }
    case "sohbet-tasindi":
      return <DevirTasarimi ogeler={[ORNEK_TASINAN]} alici />;
    case "ayarlar-tasima":
      return <AyarlarTasarimi ekran="tasima" />;
    case "komut-paleti":
      return (
        <>
          <TasarimKipi ekran="sohbet" />
          <PaletOrnegi />
        </>
      );
    case "sohbet-kayit-sorusu":
      return <KayitSorusuTasarimi />;
    case "sohbet-bilgisayar":
      return (
        <Cerceve kenar={<SohbetKenari />}>
          <SohbetEkrani
            ust={ust}
            yazmaKutusu={
              <SohbetYazmaKutusu
                ipucu={m.ipucu(veri.PROJE.ad)}
                ust={
                  <AcikProgramlar
                    programlar={["chrome"]}
                    ajan="Gemini"
                    tusVar
                    onKapat={hicbirSey}
                  />
                }
              />
            }
          >
            <Akis ogeler={ornekBilgisayar("gemini")} izinYanitla={hicbirSeyYapma} />
          </SohbetEkrani>
        </Cerceve>
      );
    case "sohbet-sormadan":
      return (
        <Cerceve kenar={<SohbetKenari />}>
          <SohbetEkrani
            ust={ust}
            yazmaKutusu={
              <SohbetYazmaKutusu
                ipucu={m.ipucu(veri.PROJE.ad)}
                ust={<SormazSeridi onGeri={hicbirSey} />}
              />
            }
          >
            <Akis ogeler={ornekBilgisayar("claude")} izinYanitla={hicbirSeyYapma} />
          </SohbetEkrani>
        </Cerceve>
      );
    case "ayarlar-kapali-olanlar":
      return <AyarlarTasarimi ekran="kapali-olanlar" />;
    case "ayarlar-bilgisayar":
      return <AyarlarTasarimi ekran="bilgisayar" />;
    case "sohbet-baglam":
      return (
        <Cerceve kenar={<SohbetKenari />}>
          <SohbetEkrani
            ust={ust}
            yazmaKutusu={
              <SohbetYazmaKutusu ipucu={m.ipucu(veri.PROJE.ad)} baglam={ORNEK_BAGLAM} baglamAcik />
            }
          >
            <SikistirmaSatiri once={184_300} sonra={21_800} />
          </SohbetEkrani>
        </Cerceve>
      );
    case "sohbet-onceki":
    case "sohbet-tirmanis":
    case "sohbet-ilerleme":
    case "sohbet-mini-uygulama-engel":
      return (
        <Cerceve kenar={<SohbetKenari />}>
          <SohbetEkrani
            ust={ust}
            yazmaKutusu={<SohbetYazmaKutusu ipucu={m.ipucu(veri.PROJE.ad)} />}
          >
            <Akis ogeler={SOHBET_ORNEKLERI[ekran]} izinYanitla={hicbirSeyYapma} />
          </SohbetEkrani>
        </Cerceve>
      );
    case "sohbet-agac":
      return <AgacTasarimi />;
    case "sohbet-catal":
      return <AgacTasarimi catal />;
    case "sohbet-kipi":
      return <AnaMenuTasarimi />;
    case "sohbet-projesiz":
      return <ProjesizTasarimi />;
    case "sohbet-projesiz-sinir":
      return <ProjesizTasarimi calisma />;
    case "sohbet-kopma":
      return <KopmaTasarimi />;
    case "sohbet-surdurulemedi":
      return <KopmaTasarimi surdurulemedi />;
    case "sohbet-plan":
      return <PlanTasarimi />;
    case "sohbet-plan-degisti":
      return <PlanTasarimi degisti />;
    case "sohbet-plan-paneli":
      return <PlanTasarimi panel="acik" />;
    case "sohbet-plan-yorumu":
      return <PlanTasarimi degisti panel="yorum" />;
    case "sohbet-ayar-taslagi":
      return <TaslakTasarimi />;
    case "sohbet-beceri-onerisi":
      return <OneriTasarimi />;
    case "sohbet-ayar-taslagi-disi":
      return <TaslakTasarimi listeDisi />;
    case "ayarlar-kisayollar":
      return <AyarlarTasarimi ekran="kisayollar" />;
    case "ayarlar-sesler-kapali":
      return <AyarlarTasarimi ekran="sesler-kapali" />;
    case "ayarlar-sesler-acik":
      return <AyarlarTasarimi ekran="sesler-acik" />;
    case "ayarlar-mcp":
      return <AyarlarTasarimi ekran="mcp" />;
    case "ayarlar-mcp-ekle":
      return <AyarlarTasarimi ekran="mcp-ekle" />;
    case "ayarlar-mcp-fark":
      return <AyarlarTasarimi ekran="mcp-fark" />;
    case "ayarlar-mcp-ice-aktar":
      return <AyarlarTasarimi ekran="mcp-ice-aktar" />;
    case "ayarlar-mcp-dene":
      return <AyarlarTasarimi ekran="mcp-dene" />;
    case "ayarlar-mcp-hesap":
      return <AyarlarTasarimi ekran="mcp-hesap" />;
    case "ayarlar-eklentiler":
      return <AyarlarTasarimi ekran="eklentiler" />;
    case "ayarlar-eklentiler-kur":
      return <AyarlarTasarimi ekran="eklentiler-kur" />;
    case "ayarlar-eklentiler-ac":
      return <AyarlarTasarimi ekran="eklentiler-ac" />;
    case "ayarlar-tetikleyiciler":
      return <AyarlarTasarimi ekran="tetikleyiciler" />;
    case "ayarlar-tetikleyiciler-kanca":
      return <AyarlarTasarimi ekran="tetikleyiciler-kanca" />;
    case "ayarlar-tetikleyiciler-uyari":
      return <AyarlarTasarimi ekran="tetikleyiciler-uyari" />;
    case "ayarlar-yedek":
      return <AyarlarTasarimi ekran="yedek" />;
    case "ayarlar-yedek-geri-yukle":
      return <AyarlarTasarimi ekran="yedek-geri-yukle" />;
    case "ayarlar-politika":
      return <AyarlarTasarimi ekran="politika" />;
    case "ayarlar-politika-bozuk":
      return <AyarlarTasarimi ekran="politika-bozuk" />;
    case "ayarlar-yonlendirme":
      return <AyarlarTasarimi ekran="yonlendirme" />;
    case "sohbet-yukseltme":
      return <YukseltmeTasarimi />;
    case "devir-gonderen":
      return <DevirTasarimi ogeler={veri.DEVIR_GONDEREN_SOHBETI} />;
    case "devir-alici":
      return <DevirTasarimi ogeler={veri.DEVIR_ALICI_SOHBETI} alici />;
    case "devir-sirada":
      return <DevirTasarimi ogeler={veri.DEVIR_SIRADA_SOHBETI} alici sirada />;
    case "yan-yana-gecis":
      return <YanYanaTasarimi ekran="gecis" />;
    case "yan-yana-2":
      return <YanYanaTasarimi ekran="2" />;
    case "yan-yana-4":
      return <YanYanaTasarimi ekran="4" />;
    case "yan-yana-6":
      return <YanYanaTasarimi ekran="6" />;
    case "yan-yana-ekle":
      return <YanYanaTasarimi ekran="ekle" />;
    case "yan-yana-yeni":
      return <YanYanaTasarimi ekran="yeni" />;
    case "yan-yana-dar":
      return <YanYanaTasarimi ekran="dar" />;
    case "yan-yana-cam":
      return (
        <CamOrnegi ornek="zorlu">
          <YanYanaTasarimi ekran="4" />
        </CamOrnegi>
      );
    case "ajan-durumlari":
      return (
        <Cerceve kenar={<SohbetKenari />}>
          <SohbetEkrani
            ust={ust}
            yazmaKutusu={<SohbetYazmaKutusu ipucu={m.ipucu(veri.PROJE.ad)} />}
          >
            <Akis
              ogeler={veri.AJAN_DURUMLARI.map((blok) => ({
                ...blok,
                alt: blok.alt ?? m.baslatilamadi,
              }))}
            />
          </SohbetEkrani>
        </Cerceve>
      );
  }
}

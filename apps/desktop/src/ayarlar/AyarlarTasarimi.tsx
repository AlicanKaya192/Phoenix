import type { ComponentProps } from "react";
import { AdaAyarlari } from "../ada/AdaAyarlari";
import { AdaBaglami } from "../ada/AdaSaglayici";
import { AjanTarayicisi } from "../ajanTarayicisi/AjanTarayicisi";
import { ORNEK_TARAYICI } from "../ajanTarayicisi/ornekTarayici";
import { BeceriDuzenleyici } from "../beceriler/BeceriDuzenleyici";
import { BecerilerSayfasi } from "../beceriler/BecerilerSayfasi";
import * as ornekBeceri from "../beceriler/ornekVeri";
import { PhoenixBecerileri } from "../beceriler/PhoenixBecerileri";
import { BilgisayarAyari } from "../bilgisayar/BilgisayarAyari";
import { useBilgisayarMetinleri } from "../bilgisayar/metinler";
import { BitisBildirimi } from "../bitisBildirimi/BitisBildirimi";
import { CamOrnegi, type CamOrnekAdi } from "../cam/CamOrnegi";
import { VARSAYILAN } from "../codexIzinleri/erisim";
import { DilBaglami } from "../dil/dil";
import { EKIP_EKRANLARI, type EkipEkrani, EkipTasarimi } from "../ekip/EkipTasarimi";
import { EklentiTasarimi } from "../eklenti/EklentiTasarimi";
import { GirisKasasi } from "../girisKasasi/GirisKasasi";
import { ORNEK_KASA } from "../girisKasasi/ornekKasa";
import { GorunumBaglami } from "../gorunum/GorunumSaglayici";
import { Gozlemci } from "../gozlemci/Gozlemci";
import { GuncellemeBaglami } from "../guncelleme/baglam";
import { ornekGuncelleme } from "../guncelleme/ornekGuncelleme";
import { HAFIZA_EKRANLARI, type HafizaEkrani, HafizaTasarimi } from "../hafiza/HafizaTasarimi";
import { Kapsayici } from "../kapsayici/Kapsayici";
import { KAPSAYICI_YOK, ORNEK_KAPSAYICI } from "../kapsayici/ornekKapsayici";
import { KisayollarOrnegi } from "../komutlar/KomutOrnegi";
import { KOPRU_YOK, Kopru } from "../kopru/Kopru";
import { MCP_EKRANLARI, type McpEkrani, McpTasarimi } from "../mcp/McpTasarimi";
import { PolitikaBaglami } from "../politika/kilitler";
import { BOZUK_POLITIKA, ORNEK_POLITIKA } from "../politika/ornekPolitika";
import type { CommandTrial } from "../protokol/uretilen/CommandTrial";
import { SesOrnegi } from "../sesler/SesOrnegi";
import { SesliBaglami } from "../sesli/SesliSaglayici";
import { ORNEK_SESLI, ORNEK_YAZILI } from "../sesli/SesliTasarimi";
import { ORNEK_CEKIRDEK } from "../sorulanModel/ornekModeller";
import { ORNEK_AN, ORNEK_DAVET, ORNEK_DOGRULAMA, ORNEK_TELEFON } from "../telefon/ornekTelefon";
import { Telefon } from "../telefon/Telefon";
import { TetikTasarimi } from "../tetik/TetikTasarimi";
import { CopKutusu } from "../vault/CopKutusu";
import { ObsidianPenceresi } from "../vault/ObsidianPenceresi";
import * as ornekVault from "../vault/ornekVault";
import { WebSayfasi } from "../webSayfasi/WebSayfasi";
import { YedekTasarimi } from "../yedek/YedekTasarimi";
import { YerelModellerGrubu } from "../yerel/YerelModellerGrubu";
import { YerelApi } from "../yerelApi/YerelApi";
import { YonlendirmeSayfasiTasarimi } from "../yonlendirme/YonlendirmeTasarimi";
import { CANLI_SAYFALAR } from "./Ayarlar";
import { AYAR_SAYFALARI, AyarlarKabugu } from "./AyarlarKabugu";
import { GenelSayfasi } from "./GenelSayfasi";
import { GorunumSayfasi } from "./GorunumSayfasi";
import { GuvenlikSayfasi } from "./GuvenlikSayfasi";
import { GuvenlikDenetimi } from "./guvenlik/GuvenlikDenetimi";
import { KapaliOlanlar } from "./guvenlik/KapaliOlanlar";
import { KayitliIzinler } from "./guvenlik/KayitliIzinler";
import * as guvenlikOrnegi from "./guvenlik/ornekVeri";
import { TanilamaPaketi } from "./guvenlik/TanilamaPaketi";
import { HakkindaSayfasi } from "./HakkindaSayfasi";
import { HesaplarSayfasi } from "./HesaplarSayfasi";
import { KomutKurallari } from "./KomutKurallari";
import * as ornek from "./ornekVeri";
import { useAyarDizini } from "./useAyarDizini";
import { VaultSayfasi } from "./VaultSayfasi";

const ETKISIZ = () => {};
const ornekDeneme = async (): Promise<CommandTrial> => ({
  decision: "ask",
  rule: ornek.ESLESEN_KALIP,
});

export type AyarEkrani =
  | "genel"
  | "dil"
  | "arama"
  | "dil-almanca"
  | "tasima"
  | "gorunum"
  | "ada"
  | "ada-sesli"
  | "ada-yazi"
  | "hesaplar"
  | "hesaplar-uyari"
  | "yonlendirme"
  | "komutlar"
  | "komutlar-duzenle"
  | "komutlar-phoenix"
  | "vault"
  | "vault-cop"
  | "vault-obsidian"
  | "guvenlik"
  | "ajan-tarayicisi"
  | "ajan-tarayicisi-uyari"
  | "giris-kasasi"
  | "giris-kasasi-uyari"
  | "kapsayici"
  | "kapsayici-yok"
  | "yerel-api"
  | "yerel-api-uyari"
  | "telefon"
  | "telefon-kod"
  | "telefon-dogrula"
  | "kopru"
  | "kopru-uyari"
  | "web-sayfasi"
  | "web-sayfasi-uyari"
  | "bitis-bildirimi"
  | "gozlemci"
  | "gozlemci-uyari"
  | "yardim"
  | "komut-kurallari"
  | "hakkinda"
  | "kayitli-izinler"
  | "kisayollar"
  | "sesler-kapali"
  | "sesler-acik"
  | "eklentiler"
  | "eklentiler-kur"
  | "eklentiler-ac"
  | "tetikleyiciler"
  | "tetikleyiciler-kanca"
  | "tetikleyiciler-uyari"
  | "yedek"
  | "yedek-geri-yukle"
  | "bilgisayar"
  | "kapali-olanlar"
  | PolitikaEkrani
  | DenetimEkrani
  | CodexEkrani
  | CamEkrani
  | McpEkrani
  | HafizaEkrani
  | EkipEkrani;

/** The frames of the glass: off, over a calm picture, and over a hard one with the file gone. */
const CAM_EKRANLARI = {
  "cam-kapali": "kapali",
  "cam-acik": "sakin",
  "cam-uc": "eksik",
} as const satisfies Record<string, CamOrnekAdi>;
type CamEkrani = keyof typeof CAM_EKRANLARI;

function camMi(ekran: AyarEkrani): ekran is CamEkrani {
  return ekran in CAM_EKRANLARI;
}

/** The frames of Codex's settings: at rest, before each loosening, and loosened. */
const CODEX_EKRANLARI = {
  codex: {},
  "codex-gevsetilirken": { codexSorusu: "when_needed" },
  "codex-gevsetildi": { codex: { erisim: ornek.GEVSEK_CODEX, uyariGizli: true } },
  "codex-hic": { codexSorusu: "never" },
  "codex-her-yer": { codexSorusu: "everywhere" },
} as const;
type CodexEkrani = keyof typeof CODEX_EKRANLARI;

function codexMi(ekran: AyarEkrani): ekran is CodexEkrani {
  return ekran in CODEX_EKRANLARI;
}

/** The frames of the audit: as a new installation is, and with settings loosened. */
const DENETIM_EKRANLARI = {
  denetim: guvenlikOrnegi.YENI_KURULUM_DENETIMI,
  "denetim-gevsek": guvenlikOrnegi.GEVSEK_DENETIM,
} as const;
type DenetimEkrani = keyof typeof DENETIM_EKRANLARI;

function denetimMi(ekran: AyarEkrani): ekran is DenetimEkrani {
  return ekran in DENETIM_EKRANLARI;
}

/** The frames of the policy file: in effect, and not understood. */
const POLITIKA_EKRANLARI = {
  politika: ORNEK_POLITIKA,
  "politika-bozuk": BOZUK_POLITIKA,
} as const;
type PolitikaEkrani = keyof typeof POLITIKA_EKRANLARI;

function politikaMi(ekran: AyarEkrani): ekran is PolitikaEkrani {
  return ekran in POLITIKA_EKRANLARI;
}

function mcpMi(ekran: AyarEkrani): ekran is McpEkrani {
  return MCP_EKRANLARI.some((mcp) => mcp === ekran);
}

function hafizaMi(ekran: AyarEkrani): ekran is HafizaEkrani {
  return HAFIZA_EKRANLARI.some((hafiza) => hafiza === ekran);
}

function ekipMi(ekran: AyarEkrani): ekran is EkipEkrani {
  return EKIP_EKRANLARI.some((ekip) => ekip === ekran);
}

const DAVET = {
  telefon: null,
  "telefon-kod": ORNEK_DAVET,
  "telefon-dogrula": ORNEK_DOGRULAMA,
};

/** The page whose menu entry stands for a view. */
function menuSayfasi(ekran: AyarEkrani) {
  if (ekran === "kayitli-izinler" || denetimMi(ekran) || politikaMi(ekran)) {
    return "guvenlik";
  }
  if (
    ekran === "komut-kurallari" ||
    ekran === "yardim" ||
    ekran === "bilgisayar" ||
    ekran === "kapali-olanlar" ||
    ekran === "ajan-tarayicisi" ||
    ekran === "ajan-tarayicisi-uyari" ||
    ekran === "giris-kasasi" ||
    ekran === "giris-kasasi-uyari" ||
    ekran === "kapsayici" ||
    ekran === "kapsayici-yok" ||
    ekran === "yerel-api" ||
    ekran === "yerel-api-uyari" ||
    ekran === "kopru" ||
    ekran === "kopru-uyari" ||
    ekran === "web-sayfasi" ||
    ekran === "web-sayfasi-uyari" ||
    ekran === "bitis-bildirimi" ||
    ekran === "gozlemci" ||
    ekran === "gozlemci-uyari" ||
    codexMi(ekran)
  ) {
    return "guvenlik";
  }
  if (ekran === "dil" || ekran === "dil-almanca" || ekran === "tasima" || ekran === "arama") {
    return "genel";
  }
  if (ekran === "telefon-kod" || ekran === "telefon-dogrula") {
    return "telefon";
  }
  if (camMi(ekran)) {
    return "gorunum";
  }
  if (ekran === "komutlar-duzenle" || ekran === "komutlar-phoenix") {
    return "komutlar";
  }
  if (mcpMi(ekran)) {
    return "mcp";
  }
  if (hafizaMi(ekran)) {
    return "hafiza";
  }
  if (ekipMi(ekran)) {
    return ekran === "ajanlar" || ekran === "roller" ? "ajanlar" : "kurallar";
  }
  if (ekran === "vault-cop" || ekran === "vault-obsidian") {
    return "vault";
  }
  if (ekran === "eklentiler-kur" || ekran === "eklentiler-ac") {
    return "eklentiler";
  }
  if (ekran === "tetikleyiciler-kanca" || ekran === "tetikleyiciler-uyari") {
    return "tetikleyiciler";
  }
  if (ekran === "yedek-geri-yukle") {
    return "yedek";
  }
  if (
    ekran === "sesler-kapali" ||
    ekran === "sesler-acik" ||
    ekran === "ada-sesli" ||
    ekran === "ada-yazi"
  ) {
    return "ada";
  }
  return ekran === "hesaplar-uyari" || ekran === "yonlendirme" ? "hesaplar" : ekran;
}

/** A settings page exactly as the design draws it, sample data and unsupported controls included. */
export function AyarlarTasarimi({ ekran }: { ekran: AyarEkrani }) {
  if (ekran === "dil-almanca") {
    return (
      <DilBaglami value="de">
        <AyarlarTasarimi ekran="genel" />
      </DilBaglami>
    );
  }
  if (ekran === "arama") {
    return <AramaTasarimi />;
  }
  return (
    <AyarlarKabugu sayfalar={AYAR_SAYFALARI} aktif={menuSayfasi(ekran)} tasarim>
      <Govde ekran={ekran} />
    </AyarlarKabugu>
  );
}

/** The menu while something is searched, over the general page. */
function AramaTasarimi() {
  const { baslik } = useBilgisayarMetinleri();
  const dizin = useAyarDizini(CANLI_SAYFALAR);
  return (
    <AyarlarKabugu
      sayfalar={AYAR_SAYFALARI}
      aktif="genel"
      tasarim
      arama={{ dizin, onAc: () => {}, ilkSorgu: baslik.split(" ")[0] }}
    >
      <Govde ekran="genel" />
    </AyarlarKabugu>
  );
}

function Govde({ ekran }: { ekran: AyarEkrani }) {
  if (ekran === "bilgisayar") {
    return (
      <GuvenlikSayfasi
        kabuk="ask_always"
        dosya="free_in_project"
        codex={{ erisim: VARSAYILAN, uyariGizli: false }}
        ekler={<BilgisayarAyari kip="ask_every_action" onKip={ETKISIZ} />}
        tumu={false}
      />
    );
  }
  if (codexMi(ekran)) {
    return (
      <GuvenlikSayfasi
        kabuk="ask_always"
        dosya="free_in_project"
        codex={{ erisim: VARSAYILAN, uyariGizli: false }}
        {...CODEX_EKRANLARI[ekran]}
        tumu
      />
    );
  }
  if (camMi(ekran)) {
    return (
      <CamOrnegi ornek={CAM_EKRANLARI[ekran]}>
        {ekran === "cam-kapali" ? <OrnekGorunum /> : <GorunumSayfasi secili="phoenix" />}
      </CamOrnegi>
    );
  }
  if (mcpMi(ekran)) {
    return <McpTasarimi ekran={ekran} />;
  }
  if (hafizaMi(ekran)) {
    return <HafizaTasarimi ekran={ekran} />;
  }
  if (ekipMi(ekran)) {
    return <EkipTasarimi ekran={ekran} />;
  }
  if (politikaMi(ekran)) {
    const politika = POLITIKA_EKRANLARI[ekran];
    return (
      <PolitikaBaglami value={politika}>
        <GuvenlikSayfasi kabuk="ask_always" dosya={politika.limits.file_mode} tumu />
      </PolitikaBaglami>
    );
  }
  if (denetimMi(ekran)) {
    return (
      <>
        <GuvenlikDenetimi denetim={DENETIM_EKRANLARI[ekran]} simdi={guvenlikOrnegi.SIMDI} />
        <TanilamaPaketi />
      </>
    );
  }
  switch (ekran) {
    case "genel":
    case "dil-almanca":
    case "arama":
      return <GenelSayfasi acilistaBaslat={false} tumu />;
    case "dil":
      return <GenelSayfasi acilistaBaslat={false} dilAcik tumu />;
    case "ada":
    case "ada-sesli":
    case "ada-yazi":
      return (
        <GorunumBaglami value={ornek.GORUNUM}>
          <AdaBaglami value={ornek.ADA}>
            <SesliBaglami
              value={ekran === "ada" ? null : ekran === "ada-yazi" ? ORNEK_YAZILI : ORNEK_SESLI}
            >
              <AdaAyarlari cekirdek={ORNEK_CEKIRDEK} />
            </SesliBaglami>
          </AdaBaglami>
        </GorunumBaglami>
      );
    case "kisayollar":
      return <KisayollarOrnegi />;
    case "sesler-kapali":
      return <SesOrnegi acik={false} />;
    case "sesler-acik":
      return <SesOrnegi acik />;
    case "eklentiler":
      return <EklentiTasarimi />;
    case "eklentiler-kur":
      return <EklentiTasarimi pencere="kur" />;
    case "eklentiler-ac":
      return <EklentiTasarimi pencere="ac" />;
    case "tetikleyiciler":
      return <TetikTasarimi />;
    case "tetikleyiciler-kanca":
      return <TetikTasarimi pencere="kanca" />;
    case "tetikleyiciler-uyari":
      return <TetikTasarimi pencere="uyari" />;
    case "yedek":
      return <YedekTasarimi />;
    case "yedek-geri-yukle":
      return <YedekTasarimi onizleme />;
    case "tasima":
      return (
        <GenelSayfasi
          acilistaBaslat={false}
          tasima={{ acik: false, onDegistir: ETKISIZ, ilkSoru: true }}
          tumu
        />
      );
    case "gorunum":
      return <OrnekGorunum />;
    case "hesaplar":
      return <OrnekHesaplar kotalar={ornek.KOTALAR} sinir={ornek.AYNI_ANDA} uyari={false} />;
    case "hesaplar-uyari":
      return <OrnekHesaplar kotalar={ornek.DOLAN_KOTALAR} sinir={ornek.COK_AJAN} uyari />;
    case "yonlendirme":
      return <YonlendirmeSayfasiTasarimi />;
    case "komutlar":
      return (
        <BecerilerSayfasi
          liste={ornekBeceri.LISTE}
          tur="skill"
          secili={ornekBeceri.SECILI}
          simdi={ornekBeceri.SIMDI}
        />
      );
    case "gozlemci":
    case "gozlemci-uyari":
      return (
        <Gozlemci
          cekirdek={ORNEK_CEKIRDEK}
          ilkDurum={
            ekran === "gozlemci"
              ? { on: true, model: { agent: "local", model: "ollama/qwen3-coder:30b" } }
              : { on: false, model: { agent: "codex", model: "gpt-6" } }
          }
          ilkSoru={ekran === "gozlemci-uyari"}
        />
      );
    case "bitis-bildirimi":
      return (
        <BitisBildirimi
          cekirdek={{ istek: async () => ({ type: "accepted" }) }}
          simdi={() => guvenlikOrnegi.SIMDI}
          ilkDurum={{
            on: true,
            host: "ornek.example",
            last: {
              at_ms: guvenlikOrnegi.SIMDI.getTime() - 120_000,
              outcome: { kind: "delivered" },
            },
          }}
        />
      );
    case "ajan-tarayicisi":
    case "ajan-tarayicisi-uyari":
      return (
        <AjanTarayicisi
          cekirdek={ORNEK_CEKIRDEK}
          ilkListe={ekran === "ajan-tarayicisi" ? ORNEK_TARAYICI : { ...ORNEK_TARAYICI, on: false }}
          ilkUyari={ekran === "ajan-tarayicisi-uyari"}
        />
      );
    case "kapali-olanlar":
      return <KapaliOlanlar acilanlar={["file_explorer"]} onDegistir={ETKISIZ} bekliyor={false} />;
    case "giris-kasasi":
    case "giris-kasasi-uyari":
      return (
        <GirisKasasi
          cekirdek={ORNEK_CEKIRDEK}
          ilkListe={
            ekran === "giris-kasasi"
              ? ORNEK_KASA
              : { ...ORNEK_KASA, on: false, logins: [], fills: [] }
          }
          ilkUyari={ekran === "giris-kasasi-uyari"}
        />
      );
    case "kapsayici":
    case "kapsayici-yok":
      return (
        <Kapsayici
          cekirdek={{ istek: async () => ({ type: "accepted" }) }}
          girisAc={async () => {}}
          ilkDurum={ekran === "kapsayici" ? ORNEK_KAPSAYICI : KAPSAYICI_YOK}
        />
      );
    case "yerel-api":
    case "yerel-api-uyari":
      return (
        <YerelApi
          cekirdek={{ istek: async () => ({ type: "accepted" }) }}
          ilkDurum={
            ekran === "yerel-api"
              ? { on: true, address: "127.0.0.1:47800", keys: ["read"] }
              : { on: false, address: null, keys: [] }
          }
          ilkUyari={ekran === "yerel-api-uyari"}
        />
      );
    case "telefon":
    case "telefon-kod":
    case "telefon-dogrula":
      return (
        <Telefon
          cekirdek={{ istek: async () => ({ type: "accepted" }) }}
          ilkDurum={{ ...ORNEK_TELEFON, invitation: DAVET[ekran] }}
          simdi={() => ORNEK_AN}
        />
      );
    case "kopru":
    case "kopru-uyari":
      return (
        <Kopru
          cekirdek={{ istek: async () => ({ type: "accepted" }) }}
          klasorSec={async () => null}
          ilkDurum={
            ekran === "kopru"
              ? {
                  ...KOPRU_YOK,
                  on: true,
                  bot: "ornek_phoenix_bot",
                  people: [{ id: "1", name: "Ben", is_user: true }],
                  invitation: { code: "K7MPQ2XD", name: "Ayşe", is_user: false, until_ms: 0 },
                }
              : { ...KOPRU_YOK, bot: "ornek_phoenix_bot" }
          }
          ilkUyari={ekran === "kopru-uyari"}
        />
      );
    case "web-sayfasi":
    case "web-sayfasi-uyari":
      return (
        <WebSayfasi
          cekirdek={{ istek: async () => ({ type: "accepted" }) }}
          kabuk={{ hazirla: async () => {}, ac: async () => {} }}
          ilkDurum={
            ekran === "web-sayfasi"
              ? { on: true, decides: false, address: "http://127.0.0.1:47804", tabs: 1 }
              : { on: false, decides: false, address: null, tabs: 0 }
          }
          ilkUyari={ekran === "web-sayfasi-uyari"}
        />
      );
    case "komutlar-phoenix":
      return (
        <PhoenixBecerileri
          cekirdek={{ istek: async () => ({ type: "accepted" }) }}
          liste={ornekBeceri.PHOENIXLI}
          onAc={() => {}}
          onDegisti={async () => {}}
          onSayfaAc={() => {}}
          bekliyor={false}
          ilkBolum="github"
          ilkSonuc={ornekBeceri.BULUNANLAR}
        />
      );
    case "komutlar-duzenle":
      return (
        <BeceriDuzenleyici
          ad={ornekBeceri.SECILI}
          yol={ornekBeceri.YOL}
          metin={ornekBeceri.METIN}
          fark={ornekBeceri.FARK}
          degisti
        />
      );
    case "vault":
      return <VaultSayfasi ayar={ornekVault.AYAR} klasor={ornekVault.KLASOR} tumu />;
    case "vault-obsidian":
      return (
        <>
          <VaultSayfasi
            ayar={{ ...ornekVault.AYAR, on: true }}
            klasor={ornekVault.KLASOR}
            onAktar={() => {}}
            tumu={false}
          />
          <ObsidianPenceresi
            cekirdek={ornekVault.AKTARIM}
            yon="in"
            vaultKlasoru={ornekVault.KLASOR}
            onKapat={() => {}}
          />
        </>
      );
    case "vault-cop":
      return <CopKutusu surumler={ornekVault.SURUMLER} simdi={ornekVault.SIMDI} />;
    case "guvenlik":
      return <GuvenlikSayfasi kabuk="ask_always" dosya="free_in_project" tumu />;
    case "yardim":
      return <GuvenlikSayfasi kabuk="ask_always" dosya="free_in_project" yardimAcik tumu />;
    case "komut-kurallari":
      return (
        <KomutKurallari
          kurallar={ornek.KURALLAR}
          onDene={ornekDeneme}
          ilkKomut={ornek.DENENEN_KOMUT}
        />
      );
    case "kayitli-izinler":
      return (
        <KayitliIzinler
          acik={false}
          izinler={guvenlikOrnegi.KAYITLI_IZINLER}
          simdi={guvenlikOrnegi.SIMDI}
          ornek
        />
      );
    case "hakkinda":
      return (
        <GuncellemeBaglami value={ornekGuncelleme({ tur: "yok" })}>
          <HakkindaSayfasi
            surum={ornek.SURUM}
            ajanlar={ornek.HESAP_RAPORLARI}
            onSayfaAc={() => {}}
            onRehber={() => {}}
          />
        </GuncellemeBaglami>
      );
  }
}

/** The design draws every switch of the page on. */
function OrnekGorunum() {
  return (
    <GorunumBaglami value={ornek.GORUNUM}>
      <GorunumSayfasi secili="phoenix" />
    </GorunumBaglami>
  );
}

type OrnekHesaplarProps = Pick<
  ComponentProps<typeof HesaplarSayfasi>,
  "kotalar" | "sinir" | "uyari"
>;

function OrnekHesaplar(ornekler: OrnekHesaplarProps) {
  return (
    <HesaplarSayfasi
      raporlar={ornek.HESAP_RAPORLARI}
      onGiris={ETKISIZ}
      onSayfaAc={ETKISIZ}
      simdi={() => ornek.HESAP_SIMDI}
      yerelModeller={<YerelModellerGrubu yerel={ornek.YEREL_MODELLER} />}
      tumu
      {...ornekler}
    />
  );
}

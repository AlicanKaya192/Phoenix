import { useCallback, useContext, useEffect, useRef, useState } from "react";
import { version } from "../../package.json";
import { AdaAyarlari } from "../ada/AdaAyarlari";
import { AdaBaglami } from "../ada/AdaSaglayici";
import { AjanTarayicisi } from "../ajanTarayicisi/AjanTarayicisi";
import { CanliBeceriler } from "../beceriler/CanliBeceriler";
import type { BildirimAyari } from "../bildirim/useBildirimler";
import { BilgisayarAyari } from "../bilgisayar/BilgisayarAyari";
import { BitisBildirimi } from "../bitisBildirimi/BitisBildirimi";
import type { DiscordAyari } from "../discord/useDiscordDurumu";
import { CanliEkip } from "../ekip/CanliEkip";
import { EklentilerSayfasi } from "../eklenti/EklentilerSayfasi";
import { GirisKasasi } from "../girisKasasi/GirisKasasi";
import { Gozlemci } from "../gozlemci/Gozlemci";
import { CanliHafiza } from "../hafiza/CanliHafiza";
import { Kapsayici } from "../kapsayici/Kapsayici";
import { KisayollarSayfasi } from "../komutlar/KisayollarSayfasi";
import { Kopru } from "../kopru/Kopru";
import type { Kota } from "../kullanim/kota";
import { CanliKurallar } from "../kurallar/CanliKurallar";
import { CanliMcp } from "../mcp/CanliMcp";
import type { AjanTuru } from "../ortak/ajanlar";
import { type Cikis, type CikisYeri, cikarken } from "../ortak/cikis";
import { PolitikaBaglami } from "../politika/kilitler";
import type { Istemci } from "../protokol/istemci";
import type { AgentLimits } from "../protokol/uretilen/AgentLimits";
import type { AgentReport } from "../protokol/uretilen/AgentReport";
import type { PermissionConfig } from "../protokol/uretilen/PermissionConfig";
import type { PolicyReport } from "../protokol/uretilen/PolicyReport";
import type { SecurityAudit } from "../protokol/uretilen/SecurityAudit";
import type { WorkspaceSettings } from "../protokol/uretilen/WorkspaceSettings";
import { ResimAyari } from "../resim/ResimAyari";
import { SesAyarlari } from "../sesler/SesAyarlari";
import { Telefon } from "../telefon/Telefon";
import type { ThemeChoice } from "../tema/tema";
import { Tetikleyiciler } from "../tetik/Tetikleyiciler";
import type { Kabuk } from "../uygulama/kabuk";
import { useSekme } from "../webSayfasi/sekme";
import { WebSayfasi } from "../webSayfasi/WebSayfasi";
import { CanliYedek } from "../yedek/CanliYedek";
import type { YerelDurum } from "../yerel/useYerelModeller";
import { YerelModellerGrubu } from "../yerel/YerelModellerGrubu";
import { YerelApi } from "../yerelApi/YerelApi";
import { CanliYonlendirme } from "../yonlendirme/CanliYonlendirme";
import { AyarlarKabugu, type AyarSayfasi } from "./AyarlarKabugu";
import { CanliVaultSayfasi } from "./CanliVaultSayfasi";
import { GecmisAktarma } from "./GecmisAktarma";
import { GenelSayfasi } from "./GenelSayfasi";
import { GorunumSayfasi } from "./GorunumSayfasi";
import { GuvenlikSayfasi, KayitHatasi } from "./GuvenlikSayfasi";
import { GuvenlikEkleri } from "./guvenlik/GuvenlikEkleri";
import { KapaliOlanlar } from "./guvenlik/KapaliOlanlar";
import { SormaAyarlari } from "./guvenlik/SormaAyarlari";
import { HakkindaSayfasi } from "./HakkindaSayfasi";
import { HesaplarSayfasi } from "./HesaplarSayfasi";
import { KomutKurallari } from "./KomutKurallari";
import { useAyarMetinleri } from "./metinler";
import { neden } from "./neden";
import { useAyaraGit } from "./useAyaraGit";
import { type AyarYeri, useAyarDizini } from "./useAyarDizini";

/** The part of the core client the settings use; tests pass a fake. */
export type AyarlarCekirdegi = Pick<Istemci, "istek">;

/** The part of the desktop shell the settings use; tests pass a fake. */
export type AyarlarKabuk = Pick<
  Kabuk,
  "acilistaBaslat" | "acilistaBaslatAyarla" | "tanilamaKaydet" | "webSayfasi"
> &
  // Where one is absent, what needs it is not offered.
  Partial<Pick<Kabuk, "klasorSec" | "anahtarDosyasiSec" | "yenidenBaslat" | "kapsayicidaGirisAc">>;

/** The pages with something that works today, in the design's menu order. */
export const CANLI_SAYFALAR = [
  "genel",
  "ajanlar",
  "kurallar",
  "komutlar",
  "hesaplar",
  "mcp",
  "eklentiler",
  "telefon",
  "ada",
  "vault",
  "hafiza",
  "gorunum",
  "guvenlik",
  "tetikleyiciler",
  "yedek",
  "kisayollar",
  "hakkinda",
] as const;
export type CanliSayfa = (typeof CANLI_SAYFALAR)[number];

function canliMi(sayfa: AyarSayfasi): sayfa is CanliSayfa {
  return CANLI_SAYFALAR.some((canli) => canli === sayfa);
}

interface Hata {
  baslik: string;
  neden: string;
}

interface AyarlarProps {
  cekirdek: AyarlarCekirdegi;
  kabuk: AyarlarKabuk;
  /** What the core last said about each agent; `null` while it has not answered. */
  ajanRaporlari: AgentReport[] | null;
  kotalar: ReadonlyMap<AjanTuru, Kota>;
  onYenidenTara: () => void;
  /** Opens a CLI's own sign-in screen in a terminal. */
  onGiris: (ajan: AjanTuru) => void;
  onSayfaAc: (adres: string) => void;
  /** The models on this computer, which the composer's menu shows too. */
  yerelDurum?: YerelDurum;
  bildirim?: BildirimAyari | null;
  discord?: DiscordAyari | null;
  tema: ThemeChoice;
  onTema: (secim: ThemeChoice) => void;
  /** The page it opens on; the general one unless something led to another. */
  ilkSayfa?: CanliSayfa;
  /** The folders of the projects Phoenix knows, and the one that is open. */
  projeler?: readonly string[];
  proje?: string | null;
  onKapat: () => void;
  /** Leaves the settings for the vault's screen. */
  onVaultAc?: () => void;
  /** Leaves the settings for the introduction. */
  onRehber?: () => void;
  /** Leaves the settings for a message of a session. */
  onMesajaGit?: (oturum: string, seq: number) => void;
  /** Where a page with text that is not saved leaves its way out, for the window's commands. */
  cikis?: CikisYeri;
  simdi?: () => Date;
}

/** The core warns when the limit goes past this; back at it, the warning no longer holds. */
const UYARISIZ_SINIR = 8;

/**
 * The settings in the live app. Only what the core and the shell support today
 * is shown; every change goes to them when the user picks it, and the page
 * shows what they hold afterwards, never the unsaved choice.
 */
export function Ayarlar({
  cekirdek,
  kabuk,
  ajanRaporlari,
  kotalar,
  onYenidenTara,
  onGiris,
  onSayfaAc,
  yerelDurum,
  bildirim,
  discord,
  tema,
  onTema,
  ilkSayfa = CANLI_SAYFALAR[0],
  onKapat,
  onVaultAc,
  onRehber,
  onMesajaGit,
  cikis,
  simdi,
  projeler = [],
  proje = null,
}: AyarlarProps) {
  const m = useAyarMetinleri();
  const { sekmede } = useSekme();
  const [sayfa, setSayfa] = useState<CanliSayfa>(ilkSayfa);
  // A plugin's agent has no account here; it is set up with its plugin.
  const hesapliAjanlar = ajanRaporlari?.filter(({ agent }) => agent !== "plugin") ?? null;
  const kendiCikisi = useRef<Cikis | null>(null);
  const cikisYeri = cikis ?? kendiCikisi;
  const adaVar = useContext(AdaBaglami) !== null;
  // Who else gets in is told in the window alone.
  const sayfalar = CANLI_SAYFALAR.filter(
    (aday) => (aday !== "ada" || adaVar) && (aday !== "telefon" || !sekmede),
  );
  const komutuDene = useCallback(
    async (command: string) => {
      const cevap = await cekirdek.istek({ method: "try_command", params: { command } });
      return cevap.type === "command_trial" ? cevap.trial : null;
    },
    [cekirdek],
  );
  const dizin = useAyarDizini(sayfalar);
  const govdeRef = useRef<HTMLDivElement>(null);
  const yerineGit = useAyaraGit(govdeRef);
  const [kurallarAcik, setKurallarAcik] = useState(false);
  const [acilis, setAcilis] = useState<boolean | null>(null);
  const [calisma, setCalisma] = useState<WorkspaceSettings | null>(null);
  const [ayar, setAyar] = useState<PermissionConfig | null>(null);
  const [sinirlar, setSinirlar] = useState<AgentLimits | null>(null);
  const [sinirUyarisi, setSinirUyarisi] = useState(false);
  const [denetim, setDenetim] = useState<SecurityAudit | null>(null);
  const [politika, setPolitika] = useState<PolicyReport | null>(null);
  const [hata, setHata] = useState<Hata | null>(null);
  const [bekliyor, setBekliyor] = useState(false);

  const acilisiOku = useCallback(async () => {
    setAcilis((await kabuk.acilistaBaslat?.()) ?? null);
  }, [kabuk]);

  const calismayiOku = useCallback(async () => {
    const cevap = await cekirdek.istek({ method: "get_workspace_settings" });
    if (cevap.type === "workspace_settings") {
      setCalisma(cevap.settings);
    }
  }, [cekirdek]);

  const ayariOku = useCallback(async () => {
    const cevap = await cekirdek.istek({ method: "get_permission_settings" });
    if (cevap.type === "permission_settings") {
      setAyar(cevap.settings);
    }
  }, [cekirdek]);

  const sinirlariOku = useCallback(async () => {
    const cevap = await cekirdek.istek({ method: "get_agent_limits" });
    if (cevap.type === "agent_limits") {
      setSinirlar(cevap.limits);
    }
  }, [cekirdek]);

  const politikayiSor = useCallback(
    async (method: "get_policy" | "read_policy_again") => {
      const cevap = await cekirdek.istek({ method });
      if (cevap.type === "policy") {
        setPolitika(cevap.policy);
      }
    },
    [cekirdek],
  );

  const okumayiDene = useCallback(
    (oku: () => Promise<void>) => {
      oku().catch((sorun: unknown) => setHata({ baslik: m.okunamadi, neden: neden(sorun) }));
    },
    [m.okunamadi],
  );

  // The first page is the general one; each other page reads its settings when opened.
  useEffect(() => okumayiDene(acilisiOku), [okumayiDene, acilisiOku]);
  useEffect(() => okumayiDene(calismayiOku), [okumayiDene, calismayiOku]);
  useEffect(() => okumayiDene(() => politikayiSor("get_policy")), [okumayiDene, politikayiSor]);
  // The palette opens the settings on this page too.
  useEffect(() => {
    if (ilkSayfa === "guvenlik") {
      okumayiDene(ayariOku);
    }
  }, [ilkSayfa, okumayiDene, ayariOku]);
  // The accounts page can also be the one it opens on.
  useEffect(() => {
    if (sayfa === "hesaplar") {
      okumayiDene(sinirlariOku);
    }
  }, [sayfa, okumayiDene, sinirlariOku]);

  const yereliTara = yerelDurum?.tara;
  useEffect(() => {
    if (sayfa === "hesaplar" && yereliTara) {
      okumayiDene(yereliTara);
    }
  }, [sayfa, okumayiDene, yereliTara]);

  // The island may have changed what agents may do; a later save sends the whole of it.
  const izinOkundu = ayar !== null;
  useEffect(() => {
    if (!izinOkundu) {
      return;
    }
    const yenidenOku = () => okumayiDene(ayariOku);
    window.addEventListener("focus", yenidenOku);
    return () => window.removeEventListener("focus", yenidenOku);
  }, [izinOkundu, okumayiDene, ayariOku]);

  /** Writes a change, then reads back what was kept; resolves to whether it was taken. */
  const degistir = async (
    yaz: () => Promise<unknown>,
    oku: () => Promise<unknown> = async () => {},
    baslik = m.kaydedilemedi,
  ) => {
    setBekliyor(true);
    try {
      await yaz();
      setHata(null);
      await oku();
      return true;
    } catch (sorun) {
      setHata({ baslik, neden: neden(sorun) });
      return false;
    } finally {
      setBekliyor(false);
    }
  };

  /** Sends the whole configuration to the core. */
  const kaydet = (yeni: PermissionConfig) =>
    degistir(
      () => cekirdek.istek({ method: "set_permission_settings", params: { settings: yeni } }),
      ayariOku,
    );

  const calismayiKaydet = (yeni: WorkspaceSettings) =>
    degistir(
      () => cekirdek.istek({ method: "set_workspace_settings", params: { settings: yeni } }),
      calismayiOku,
    );

  /** What is left of the settings changes with the limits, and so do the agents that may work. */
  const politikayiYenidenOku = () =>
    degistir(
      () => politikayiSor("read_policy_again"),
      () => {
        onYenidenTara();
        return Promise.all([ayariOku(), calismayiOku()]);
      },
      m.okunamadi,
    );

  const siniriKaydet = (yeni: AgentLimits) =>
    degistir(async () => {
      const cevap = await cekirdek.istek({
        method: "set_agent_limits",
        params: { limits: yeni },
      });
      if (cevap.type === "agent_limits_saved" && cevap.warn_about_usage) {
        setSinirUyarisi(true);
      }
    }, sinirlariOku);

  const sec = (yeni: AyarSayfasi) => {
    if (yeni === sayfa) {
      sayfayaGec(yeni);
    } else if (canliMi(yeni)) {
      cikarken(cikisYeri, () => sayfayaGec(yeni));
    }
  };
  const ayariAc = (yer: AyarYeri) => {
    const ac = () => {
      sayfayaGec(yer.sayfa);
      yerineGit(yer);
    };
    if (yer.sayfa === sayfa) {
      ac();
    } else {
      cikarken(cikisYeri, ac);
    }
  };
  const sayfayaGec = (yeni: CanliSayfa) => {
    setSayfa(yeni);
    setKurallarAcik(false);
    setHata(null);
    if (yeni === "genel" && acilis === null) {
      okumayiDene(acilisiOku);
    }
    if (yeni === "genel" && calisma === null) {
      okumayiDene(calismayiOku);
    }
    if (yeni === "guvenlik" && !ayar) {
      okumayiDene(ayariOku);
    }
  };

  const hataKarti = hata && <KayitHatasi baslik={hata.baslik} neden={hata.neden} />;

  const govde = () => {
    switch (sayfa) {
      case "genel":
        if (acilis === null && kabuk.acilistaBaslat) {
          return hataKarti;
        }
        return (
          <GenelSayfasi
            acilistaBaslat={acilis}
            onAcilistaBaslat={(acik) =>
              void degistir(async () => kabuk.acilistaBaslatAyarla?.(acik), acilisiOku)
            }
            worktree={
              calisma && {
                acik: calisma.worktree_per_session,
                onDegistir: (acik) =>
                  void calismayiKaydet({ ...calisma, worktree_per_session: acik }),
              }
            }
            tasima={
              calisma && {
                acik: calisma.moving_chats_on,
                onDegistir: (acik) => void calismayiKaydet({ ...calisma, moving_chats_on: acik }),
              }
            }
            bildirim={bildirim}
            discord={discord}
            aktarma={
              kabuk.klasorSec && !sekmede ? (
                <GecmisAktarma cekirdek={cekirdek} klasorSec={kabuk.klasorSec.bind(kabuk)} />
              ) : null
            }
            bekliyor={bekliyor}
            hata={hataKarti}
            tumu={false}
          />
        );
      case "hesaplar":
        return (
          <HesaplarSayfasi
            raporlar={hesapliAjanlar}
            kotalar={kotalar}
            onYenidenTara={onYenidenTara}
            onGiris={onGiris}
            onSayfaAc={onSayfaAc}
            sinir={sinirlar?.max_running_turns ?? null}
            onSinir={(sinir) => {
              if (sinirlar && !bekliyor) {
                void siniriKaydet({ ...sinirlar, max_running_turns: sinir });
              }
            }}
            uyari={sinirUyarisi && sinirlar !== null && sinirlar.max_running_turns > UYARISIZ_SINIR}
            onUyariOkundu={() => setSinirUyarisi(false)}
            hata={hataKarti}
            simdi={simdi}
            yerelModeller={
              yerelDurum?.yerel && (
                <YerelModellerGrubu
                  yerel={yerelDurum.yerel}
                  araniyor={yerelDurum.araniyor}
                  bekliyor={bekliyor}
                  onTara={() => okumayiDene(yerelDurum.tara)}
                  onArama={(acik) => void degistir(() => yerelDurum.aramayiAyarla(acik))}
                  onModel={(kimlik, acik) =>
                    void degistir(() => yerelDurum.modeliAyarla(kimlik, acik))
                  }
                />
              )
            }
            yonlendirme={
              <CanliYonlendirme
                cekirdek={cekirdek}
                raporlar={hesapliAjanlar}
                yerel={yerelDurum?.yerel ?? null}
              />
            }
            tumu={false}
          />
        );
      case "komutlar":
        return (
          <CanliBeceriler
            cekirdek={cekirdek}
            cikis={cikisYeri}
            onSayfaAc={onSayfaAc}
            oneri={
              calisma && {
                acik: calisma.skill_suggestions_on,
                onDegistir: (acik) =>
                  void calismayiKaydet({ ...calisma, skill_suggestions_on: acik }),
              }
            }
            simdi={simdi}
          />
        );
      case "mcp":
        return <CanliMcp cekirdek={cekirdek} simdi={simdi} />;
      case "eklentiler":
        return (
          <EklentilerSayfasi
            cekirdek={cekirdek}
            onKlasorSec={kabuk.klasorSec?.bind(kabuk)}
            onMcp={() => sec("mcp")}
            onDegisti={onYenidenTara}
          />
        );
      case "ada":
        return (
          <>
            <AdaAyarlari cekirdek={cekirdek} />
            <SesAyarlari />
          </>
        );
      case "vault":
        return (
          <CanliVaultSayfasi
            cekirdek={cekirdek}
            klasorSec={kabuk.klasorSec?.bind(kabuk)}
            onVaultAc={onVaultAc}
            simdi={simdi}
          />
        );
      case "ajanlar":
        return <CanliEkip cekirdek={cekirdek} />;
      case "kurallar":
        return <CanliKurallar cekirdek={cekirdek} />;
      case "hafiza":
        return <CanliHafiza cekirdek={cekirdek} onMesajaGit={onMesajaGit} simdi={simdi} />;
      case "gorunum":
        return <GorunumSayfasi secili={tema} onSec={onTema} />;
      case "guvenlik":
        if (!ayar) {
          return hataKarti;
        }
        return kurallarAcik ? (
          <KomutKurallari
            kurallar={ayar.rules}
            onKaydet={(kurallar) => kaydet({ ...ayar, rules: kurallar })}
            bekliyor={bekliyor}
            hata={hataKarti}
            onDene={komutuDene}
          />
        ) : (
          <GuvenlikSayfasi
            kabuk={ayar.shell_mode}
            dosya={ayar.file_mode}
            codex={{ erisim: ayar.codex, uyariGizli: ayar.codex_warning_hidden }}
            onCodex={({ erisim, uyariGizli }) =>
              void kaydet({ ...ayar, codex: erisim, codex_warning_hidden: uyariGizli })
            }
            onKabuk={(kip) => {
              if (kip !== ayar.shell_mode) {
                void kaydet({ ...ayar, shell_mode: kip });
              }
            }}
            onDosya={(kip) => {
              if (kip !== ayar.file_mode) {
                void kaydet({ ...ayar, file_mode: kip });
              }
            }}
            bekliyor={bekliyor}
            onKomutKurallari={() => {
              setKurallarAcik(true);
              setHata(null);
            }}
            onPolitikayiOku={() => void politikayiYenidenOku()}
            hata={hataKarti}
            ekler={
              <>
                <BilgisayarAyari
                  kip={ayar.computer}
                  onKip={(kip) => void kaydet({ ...ayar, computer: kip })}
                  bekliyor={bekliyor}
                />
                <SormaAyarlari
                  ayar={ayar}
                  onDegistir={(yeni) => void kaydet({ ...ayar, ...yeni })}
                  bekliyor={bekliyor}
                />
                <KapaliOlanlar
                  acilanlar={ayar.opened}
                  onDegistir={(opened) => void kaydet({ ...ayar, opened })}
                  bekliyor={bekliyor}
                />
                {/* It takes keys and opens a terminal: the window's alone, like the doors below. */}
                {!sekmede && (
                  <Kapsayici cekirdek={cekirdek} girisAc={kabuk.kapsayicidaGirisAc?.bind(kabuk)} />
                )}
                <AjanTarayicisi cekirdek={cekirdek} />
                <GirisKasasi cekirdek={cekirdek} />
                <ResimAyari />
                {/* Who else gets in is told in the window alone; no tab opens another one. */}
                {!sekmede && (
                  <>
                    <Kopru cekirdek={cekirdek} klasorSec={kabuk.klasorSec?.bind(kabuk)} />
                    <YerelApi cekirdek={cekirdek} />
                  </>
                )}
                {kabuk.webSayfasi && <WebSayfasi cekirdek={cekirdek} kabuk={kabuk.webSayfasi} />}
                <BitisBildirimi cekirdek={cekirdek} simdi={simdi} />
                <Gozlemci cekirdek={cekirdek} />
                <GuvenlikEkleri
                  cekirdek={cekirdek}
                  tanilamaKaydet={kabuk.tanilamaKaydet}
                  kayitAcik={ayar.saved_rules_on}
                  onKayitAcik={(acik) => void kaydet({ ...ayar, saved_rules_on: acik })}
                  bekliyor={bekliyor}
                  denetim={denetim}
                  onDenetim={setDenetim}
                  simdi={simdi}
                />
              </>
            }
            tumu={false}
          />
        );
      case "tetikleyiciler":
        return (
          <Tetikleyiciler
            cekirdek={cekirdek}
            projeler={projeler}
            proje={proje}
            onKlasorSec={kabuk.klasorSec?.bind(kabuk)}
            simdi={simdi}
          />
        );
      case "telefon":
        return <Telefon cekirdek={cekirdek} />;
      case "yedek":
        return <CanliYedek cekirdek={cekirdek} kabuk={kabuk} simdi={simdi} />;
      case "kisayollar":
        return <KisayollarSayfasi />;
      case "hakkinda":
        return (
          <HakkindaSayfasi
            surum={version}
            ajanlar={hesapliAjanlar}
            onSayfaAc={onSayfaAc}
            onRehber={onRehber}
          />
        );
    }
  };

  return (
    <AyarlarKabugu
      sayfalar={sayfalar}
      aktif={sayfa}
      tasarim={false}
      arama={{ dizin, onAc: ayariAc }}
      govdeRef={govdeRef}
      onSec={sec}
      onKapat={() => cikarken(cikisYeri, onKapat)}
    >
      <PolitikaBaglami value={politika}>{govde()}</PolitikaBaglami>
    </AyarlarKabugu>
  );
}

import { type ReactNode, useContext } from "react";
import { useTarayiciMetinleri } from "../../ajanTarayicisi/metinler";
import { useBitisMetinleri } from "../../bitisBildirimi/metinler";
import { useCodexIzinMetinleri } from "../../codexIzinleri/metinler";
import { DilBaglami } from "../../dil/dil";
import { useEklentiMetinleri } from "../../eklenti/metinler";
import { useGozlemciMetinleri } from "../../gozlemci/metinler";
import { useHafizaMetinleri } from "../../hafiza/metinler";
import { useKopruMetinleri } from "../../kopru/metinler";
import { useMcpMetinleri } from "../../mcp/metinler";
import { useBirlestirmeMetinleri } from "../../oda/birlestirme/metinler";
import { useEkipOdasiMetinleri } from "../../oda/ekipOdasi/metinler";
import { useOncekiMetinleri } from "../../onceki/metinler";
import { Simge } from "../../ortak/Simge";
import { usePolitikaMetinleri } from "../../politika/metinler";
import { politikaSorunu } from "../../politika/PolitikaSeridi";
import type { AuditFinding } from "../../protokol/uretilen/AuditFinding";
import type { AuditState } from "../../protokol/uretilen/AuditState";
import type { PolicyState } from "../../protokol/uretilen/PolicyState";
import type { SecurityAudit } from "../../protokol/uretilen/SecurityAudit";
import { useTasimaMetinleri } from "../../tasima/metinler";
import { useTelefonMetinleri } from "../../telefon/metinler";
import { useTarihMetni } from "../../uygulama/tarihMetni";
import { useVaultMetinleri } from "../../vault/metinler";
import { useWebSayfasiMetinleri } from "../../webSayfasi/metinler";
import { useYedekMetinleri } from "../../yedek/metinler";
import { useKucukZaman } from "../../yedek/zaman";
import { useYerelApiMetinleri } from "../../yerelApi/metinler";
import { useYonlendirmeMetinleri } from "../../yonlendirme/metinler";
import { useAyarMetinleri } from "../metinler";
import { Grup, Satir } from "../parcalar";
import type { AyarYeri } from "./ayarYeri";
import { useGuvenlikMetinleri } from "./metinler";
import "./guvenlik.css";

/** What a finding says, and the setting it is about. */
interface Madde {
  metin: string;
  ayrinti?: string;
  yer?: AyarYeri;
}

const UYARILAR: readonly AuditState[] = ["loosened", "failed", "unchecked"];

/** Worth a warning, but no settings: an exported key, and a policy file this account may change. */
const AYAR_OLMAYANLAR: readonly AuditFinding["check"][] = ["backup_key", "policy_file_protected"];

function uyariMi({ state }: AuditFinding): boolean {
  return UYARILAR.includes(state);
}

/** The option names stand in a sentence here, after a colon. */
function useKucukBaslat(): (metin: string) => string {
  const dil = useContext(DilBaglami);
  return (metin) => metin.charAt(0).toLocaleLowerCase(dil) + metin.slice(1);
}

function useMadde(simdi: Date): (bulgu: AuditFinding) => Madde {
  const m = useGuvenlikMetinleri();
  const ayar = useAyarMetinleri();
  const codex = useCodexIzinMetinleri();
  const tasima = useTasimaMetinleri();
  const mcp = useMcpMetinleri();
  const kuyruk = useBirlestirmeMetinleri();
  const odalar = useEkipOdasiMetinleri();
  const yonlendirme = useYonlendirmeMetinleri();
  const yerelApi = useYerelApiMetinleri();
  const webSayfasi = useWebSayfasiMetinleri();
  const kopru = useKopruMetinleri();
  const telefon = useTelefonMetinleri();
  const eklenti = useEklentiMetinleri();
  const bitis = useBitisMetinleri();
  const tarayici = useTarayiciMetinleri();
  const gozlemci = useGozlemciMetinleri();
  const politika = usePolitikaMetinleri();
  const { denetim } = politika;
  const { ayar: vault } = useVaultMetinleri();
  const hafiza = useHafizaMetinleri();
  const onceki = useOncekiMetinleri();
  const yedek = useYedekMetinleri();
  const kucuk = useKucukBaslat();
  const zaman = useKucukZaman(simdi);
  const ayarHali = (state: AuditState): string => {
    switch (state) {
      case "loosened":
        return m.gevsetildi;
      case "stricter":
        return m.dahaSiki;
      default:
        return m.yeniKurulumdaki;
    }
  };
  const politikaMaddesi = (found: PolicyState): Madde => {
    switch (found.kind) {
      case "absent":
        return { metin: denetim.yok, ayrinti: denetim.yokAyrinti };
      case "active":
        return { metin: politika.etkin, ayrinti: denetim.etkinAyrinti };
      case "broken":
        return {
          metin: politika.okunamadi,
          ayrinti: birlesik(politikaSorunu(found, politika), denetim.bozukAyrinti),
        };
    }
  };
  return (bulgu) => {
    const { state } = bulgu;
    switch (bulgu.check) {
      case "loopback_only":
        return { metin: state === "passed" ? m.yalnizBuBilgisayar : m.baskalariErisebilir };
      case "store_encrypted":
        if (state === "unchecked") {
          return { metin: m.kayitBakilamadi };
        }
        return { metin: state === "passed" ? m.kayitSifreli : m.kayitSifresiz };
      case "data_folder_closed":
        return state === "passed"
          ? { metin: m.klasorKapali, ayrinti: m.klasorKapaliAyrinti }
          : { metin: m.klasorAcik };
      case "shell_commands":
        return {
          metin: `${ayar.kabukKomutlari}: ${kucuk(ayar.kabukKipleri[bulgu.mode])}`,
          ayrinti: ayarHali(state),
          yer: "kabuk",
        };
      case "file_changes":
        return {
          metin: `${ayar.dosyaYazma}: ${kucuk(ayar.dosyaKipleri[bulgu.mode])}`,
          ayrinti: ayarHali(state),
        };
      case "codex": {
        const { approval, write_scope } = bulgu.access;
        const sorulmayan = {
          every_action: null,
          when_needed: m.baziIslemlerSorulmaz,
          never: m.hicbirIslemSorulmaz,
        }[approval];
        return {
          metin: `Codex: ${kucuk(codex.onay[approval].ad)}, ${kucuk(codex.yazma[write_scope].ad)}`,
          ayrinti: birlesik(ayarHali(state), sorulmayan),
          yer: "codex",
        };
      }
      case "saved_rules": {
        const { on, count } = bulgu;
        const sayi = on ? m.gecerliIzin(count) : count > 0 && m.uygulanmayanIzin(count);
        return {
          metin: `${m.kayitliIzinler}: ${on ? m.acik : m.kapali}`,
          ayrinti: birlesik(ayarHali(state), sayi),
          yer: "kayitli",
        };
      }
      case "mcp_servers":
        return {
          metin: mcp.denetim(bulgu.count),
          ayrinti: birlesik(ayarHali(state), bulgu.count > 0 && ayar.sayfalar.mcp),
        };
      case "local_api":
        return {
          metin: `${yerelApi.baslik}: ${bulgu.on ? m.acik : m.kapali}`,
          ayrinti: birlesik(ayarHali(state), bulgu.read && yerelApi.denetimOkur),
          yer: "yerelApi",
        };
      case "web_page":
        return {
          metin: `${webSayfasi.baslik}: ${bulgu.on ? m.acik : m.kapali}`,
          ayrinti: birlesik(ayarHali(state), bulgu.decides && webSayfasi.denetimKarar),
          yer: "webSayfasi",
        };
      case "phones":
        return {
          metin: `${telefon.baslik}: ${bulgu.on ? m.acik : m.kapali}`,
          ayrinti: birlesik(
            ayarHali(state),
            bulgu.on && telefon.denetim(bulgu.phones),
            bulgu.on && bulgu.answers && telefon.onaylar,
            bulgu.on && ayar.sayfalar.telefon,
          ),
        };
      case "bridge":
        return {
          metin: `${kopru.baslik}: ${bulgu.on ? m.acik : m.kapali}`,
          ayrinti: birlesik(
            ayarHali(state),
            bulgu.on && kopru.denetimKisi(bulgu.people),
            bulgu.on && bulgu.keeps_permissions && kopru.izinler,
          ),
          yer: "kopru",
        };
      case "plugins":
        return {
          metin: eklenti.denetim(bulgu.count),
          ayrinti: birlesik(ayarHali(state), bulgu.count > 0 && ayar.sayfalar.eklentiler),
        };
      case "agent_browser":
        return {
          metin: `${tarayici.baslik}: ${bulgu.on ? m.acik : m.kapali}`,
          ayrinti: birlesik(
            ayarHali(state),
            bulgu.on &&
              (bulgu.asks ? tarayici.denetim(bulgu.sites) : `${tarayici.sorulur}: ${m.kapali}`),
            bulgu.writes_secrets && tarayici.gizli,
          ),
          yer: "ajanTarayicisi",
        };
      case "watcher":
        return {
          metin: `${gozlemci.baslik}: ${bulgu.on ? m.acik : m.kapali}`,
          ayrinti: ayarHali(state),
          yer: "gozlemci",
        };
      case "finish_notice":
        return {
          metin: `${bitis.baslik}: ${bulgu.on ? m.acik : m.kapali}`,
          ayrinti: ayarHali(state),
          yer: "bitisBildirimi",
        };
      case "merge_queues":
        return { metin: kuyruk.denetim(bulgu.count), ayrinti: ayarHali(state) };
      case "moving_chats":
        return {
          metin: `${tasima.ayar}: ${bulgu.on ? m.acik : m.kapali}`,
          ayrinti: birlesik(ayarHali(state), bulgu.on && ayar.sayfalar.genel),
        };
      case "model_routing":
        return {
          metin: `${yonlendirme.baslik}: ${bulgu.on ? m.acik : m.kapali}`,
          ayrinti: birlesik(ayarHali(state), bulgu.on && ayar.sayfalar.hesaplar),
        };
      case "vault_for_agents":
        return {
          metin: `${vault.ajanlar}: ${bulgu.read ? m.acik : m.kapali}`,
          ayrinti: birlesik(
            ayarHali(state),
            bulgu.commands && vault.kabuk,
            bulgu.write && vault.yaz,
          ),
        };
      case "memory":
        return {
          metin: hafiza.acikMi(bulgu.on),
          ayrinti: birlesik(
            ayarHali(state),
            bulgu.merging && hafiza.otomatik,
            bulgu.past_sessions && onceki.denetim,
            bulgu.keeps_unasked && `${hafiza.yazimAd}: ${m.kapali}`,
            bulgu.across_projects && hafiza.projelerArasi,
          ),
        };
      case "secret_scans": {
        const { memory, vault: notlar, backups } = bulgu;
        return {
          metin: `${yedek.sirTaramasi}: ${memory && notlar && backups ? m.acik : m.kapali}`,
          ayrinti: birlesik(
            ayarHali(state),
            !memory && ayar.sayfalar.hafiza,
            !notlar && ayar.sayfalar.vault,
            !backups && ayar.sayfalar.yedek,
          ),
        };
      }
      case "backups_encrypted":
        return {
          metin: `${ayar.sayfalar.yedek}, ${kucuk(yedek.sifreleme)}: ${bulgu.on ? m.acik : m.kapali}`,
          ayrinti: ayarHali(state),
        };
      case "rooms":
        return { metin: odalar.denetim(bulgu.count), ayrinti: ayarHali(state) };
      case "policy_file":
        return politikaMaddesi(bulgu.found);
      case "policy_file_protected":
        if (state === "loosened") {
          return { metin: denetim.korunmuyor, ayrinti: denetim.korunmuyorAyrinti };
        }
        return { metin: state === "passed" ? denetim.korunuyor : denetim.bakilamadi };
      case "backup_key": {
        const { exported_at_ms: an } = bulgu;
        return {
          metin: m.yedekAnahtari,
          ayrinti: an === null ? m.anahtarAktarilmadi : m.anahtarAktarildi(zaman(an)),
        };
      }
    }
  };
}

function birlesik(...parcalar: (string | null | false)[]): string {
  return parcalar.filter(Boolean).join(" · ");
}

interface GuvenlikDenetimiProps {
  /** The last audit; `null` until the user asks for one. */
  denetim: SecurityAudit | null;
  simdi: Date;
  onDenetle?: () => void;
  onAyaraGit?: (yer: AyarYeri) => void;
  bekliyor?: boolean;
  /** Why the last audit could not be made. */
  hata?: ReactNode;
}

/** What the core found about its own security when asked (v6b.py `guvenlik_denetimi`). */
export function GuvenlikDenetimi({
  denetim,
  simdi,
  onDenetle,
  onAyaraGit,
  bekliyor = false,
  hata,
}: GuvenlikDenetimiProps) {
  const m = useGuvenlikMetinleri();
  const tarih = useTarihMetni(simdi);
  const kucuk = useKucukBaslat();
  const madde = useMadde(simdi);
  const bulgular = denetim?.findings ?? [];
  const gevsek = bulgular.filter(
    ({ check, state }) => state === "loosened" && !AYAR_OLMAYANLAR.includes(check),
  ).length;
  const ozet = birlesik(
    m.madde(bulgular.length),
    m.uyari(bulgular.filter(uyariMi).length),
    gevsek > 0 && m.ayarGevsetildi(gevsek),
  );
  return (
    <>
      {hata}
      <Grup baslik={m.guvenlikDenetimi}>
        <Satir
          ad={denetim ? m.sonDenetim(kucuk(tarih(denetim.at_ms))) : m.henuzDenetlenmedi}
          aciklama={denetim ? ozet : undefined}
        >
          <button
            type="button"
            className="btn2"
            disabled={bekliyor}
            aria-busy={bekliyor || undefined}
            onClick={onDenetle}
          >
            <Simge ad="shield" boyut={14} />
            {m.simdiDenetle}
          </button>
        </Satir>
        {bulgular.length > 0 && (
          <ul className="gd-liste" aria-label={m.guvenlikDenetimi}>
            {bulgular.map((bulgu) => {
              const { metin, ayrinti, yer } = madde(bulgu);
              const uyari = uyariMi(bulgu);
              return (
                <li key={bulgu.check} className={uyari ? "gd-madde gd-uyari" : "gd-madde"}>
                  <Simge
                    ad={uyari ? "alert" : "check"}
                    boyut={15}
                    kalinlik={uyari ? undefined : 2}
                  />
                  <span>
                    {metin}
                    {ayrinti && <em>{ayrinti}</em>}
                  </span>
                  {bulgu.state === "loosened" && yer && (
                    <button
                      type="button"
                      className="lnk"
                      aria-label={`${m.ayaraGit}: ${metin}`}
                      onClick={() => onAyaraGit?.(yer)}
                    >
                      {m.ayaraGit}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Grup>
      <span className="help">{m.denetimNotu}</span>
    </>
  );
}

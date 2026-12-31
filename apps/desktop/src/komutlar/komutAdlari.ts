import { useAgacMetinleri } from "../agac/metinler";
import { useAktarmaMetinleri } from "../aktarma/metinler";
import { useAyarMetinleri } from "../ayarlar/metinler";
import { useDevirMetinleri } from "../devir/metinler";
import { useFarkMetinleri } from "../fark/metinler";
import { useNoktaMetinleri } from "../noktalar/metinler";
import { useOnizlemeMetinleri } from "../onizleme/metinler";
import { AJAN_ADLARI } from "../ortak/ajanlar";
import { usePlanMetinleri } from "../plan/metinler";
import { useProjesizMetinleri } from "../projesiz/metinler";
import { useSohbetMetinleri } from "../sohbet/metinler";
import { useTasimaMetinleri } from "../tasima/metinler";
import { useTerminalMetinleri } from "../terminal/metinler";
import { useUygulamaMetinleri } from "../uygulama/metinler";
import { useVaultMetinleri } from "../vault/metinler";
import { useYanYanaMetinleri } from "../yanYana/metinler";
import type { KomutKimligi, KomutYeri } from "./komutlar";
import { useKomutMetinleri } from "./metinler";

/** Commands take the name of the button or menu entry that does the same, so both read alike. */
export function useKomutAdlari(): Record<KomutKimligi, string> {
  const m = useKomutMetinleri();
  const uygulama = useUygulamaMetinleri();
  const sohbet = useSohbetMetinleri();
  const ayar = useAyarMetinleri();
  const bolme = useYanYanaMetinleri();
  const { degisiklikler } = useFarkMetinleri();
  const { noktalar } = useNoktaMetinleri();
  const { onizleme } = useOnizlemeMetinleri();
  const { terminal } = useTerminalMetinleri();
  const aktarma = useAktarmaMetinleri();
  const { devret } = useDevirMetinleri();
  const tasima = useTasimaMetinleri();
  const agac = useAgacMetinleri();
  const plan = usePlanMetinleri();
  const { projesizOturum } = useProjesizMetinleri();
  const { vault, ayarlariAc: vaultAyarlari } = useVaultMetinleri();
  return {
    "yeni-oturum": uygulama.yeniOturum,
    ara: uygulama.ara,
    "komut-paleti": m.palet,
    ayarlar: uygulama.ayarlar,
    "klasor-sec": uygulama.klasorSec,
    "projesiz-oturum": projesizOturum,
    "sohbet-aktar": aktarma.baslik,
    "kontrol-odasi": sohbet.kontrolOdasi,
    "sohbete-don": ayar.sohbeteDon,
    vault,
    "duzen-1": bolme.bolmeSayisi(1),
    "duzen-2": bolme.bolmeSayisi(2),
    "duzen-4": bolme.bolmeSayisi(4),
    "duzen-6": bolme.bolmeSayisi(6),
    "bolmeye-gec": m.bolmeyeGec,
    "bolme-kapat": bolme.kapat,
    "bolme-tek-basina": bolme.tekBasina,
    "bolme-degistir": bolme.degistir,
    degisiklikler,
    "kontrol-noktalari": noktalar,
    onizleme,
    terminal,
    "oturum-agaci": agac.agac,
    catalla: agac.catalla,
    devret,
    "once-plan": plan.oncePlan,
    "once-plan-kapat": plan.planIsteme,
    "tasi-claude": tasima.baslik(AJAN_ADLARI.claude.ad),
    "tasi-codex": tasima.baslik(AJAN_ADLARI.codex.ad),
    "tasi-gemini": tasima.baslik(AJAN_ADLARI.gemini.ad),
    "listeden-kaldir": sohbet.listedenKaldir,
    "ayar-ajanlar": ayar.sayfalar.ajanlar,
    "ayar-kurallar": ayar.sayfalar.kurallar,
    "ayar-hesaplar": ayar.sayfalar.hesaplar,
    "ayar-komutlar": ayar.sayfalar.komutlar,
    "ayar-mcp": ayar.sayfalar.mcp,
    "ayar-eklentiler": ayar.sayfalar.eklentiler,
    "ayar-ada": ayar.sayfalar.ada,
    // The vault itself is a command too, and its page has the same name.
    "ayar-vault": vaultAyarlari,
    "ayar-hafiza": ayar.sayfalar.hafiza,
    "ayar-gorunum": ayar.sayfalar.gorunum,
    "ayar-guvenlik": ayar.sayfalar.guvenlik,
    "ayar-tetikleyiciler": ayar.sayfalar.tetikleyiciler,
    "ayar-yedek": ayar.sayfalar.yedek,
    "ayar-kisayollar": ayar.sayfalar.kisayollar,
    "ayar-hakkinda": ayar.sayfalar.hakkinda,
  };
}

/** What the palette writes about where a command stands. */
export function useKomutYerleri(): Record<KomutYeri, string> {
  const m = useKomutMetinleri();
  const uygulama = useUygulamaMetinleri();
  const bolme = useYanYanaMetinleri();
  const { kontrolOdasi } = useSohbetMetinleri();
  return {
    kenar: uygulama.kenarCubugu,
    menu: uygulama.menu,
    oturumMenusu: m.yerler.oturumMenusu,
    baslik: m.yerler.baslik,
    cevapAlti: m.yerler.cevapAlti,
    yeniOturum: uygulama.yeniOturum,
    duzen: `${m.yerler.baslik} › ${bolme.duzen}`,
    bolmeMenusu: bolme.menu,
    ayarlar: uygulama.ayarlar,
    ayarlarVeOda: `${uygulama.ayarlar}, ${kontrolOdasi}`,
  };
}

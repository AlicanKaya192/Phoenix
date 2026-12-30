import { useAdaMetinleri } from "../ada/metinler";
import { useEkMetinleri } from "../adaEk/metinler";
import { useAdaSorMetinleri } from "../adaSor/metinler";
import { useTarayiciMetinleri } from "../ajanTarayicisi/metinler";
import { useBeceriMetinleri } from "../beceriler/metinler";
import { usePhoenixBeceriMetinleri } from "../beceriler/phoenixMetinleri";
import { useOneriMetinleri } from "../beceriOnerisi/metinler";
import { useBildirimMetinleri } from "../bildirim/metinler";
import { useBilgisayarMetinleri } from "../bilgisayar/metinler";
import { useBitisMetinleri } from "../bitisBildirimi/metinler";
import { useCamMetinleri } from "../cam/metinler";
import { useCodexIzinMetinleri } from "../codexIzinleri/metinler";
import { useDikteMetinleri } from "../dikte/metinler";
import { useDiscordMetinleri } from "../discord/metinler";
import { useEklentiMetinleri } from "../eklenti/metinler";
import { useKasaMetinleri } from "../girisKasasi/metinler";
import { useGozlemciMetinleri } from "../gozlemci/metinler";
import { useHafizaMetinleri } from "../hafiza/metinler";
import { useHakkindaMetinleri } from "../hakkinda/metinler";
import { useKapsayiciMetinleri } from "../kapsayici/metinler";
import { useKayitMetinleri } from "../kayit/metinler";
import { useKomutMetinleri } from "../komutlar/metinler";
import { useKopruMetinleri } from "../kopru/metinler";
import { useMcpMetinleri } from "../mcp/metinler";
import { useOncekiMetinleri } from "../onceki/metinler";
import { usePolitikaMetinleri } from "../politika/metinler";
import { useResimMetinleri } from "../resim/metinler";
import { useSesMetinleri } from "../sesler/metinler";
import { SES_OLAYLARI } from "../sesler/sesAyari";
import { useSesliMetinleri } from "../sesli/metinler";
import { useTasimaMetinleri } from "../tasima/metinler";
import { useTelefonMetinleri } from "../telefon/metinler";
import { useTetikMetinleri } from "../tetik/metinler";
import { useVaultMetinleri } from "../vault/metinler";
import { useWebSayfasiMetinleri } from "../webSayfasi/metinler";
import { useYedekMetinleri } from "../yedek/metinler";
import { useYerelApiMetinleri } from "../yerelApi/metinler";
import { useYonlendirmeMetinleri } from "../yonlendirme/metinler";
import type { CanliSayfa } from "./Ayarlar";
import { useGuvenlikMetinleri } from "./guvenlik/metinler";
import { useAyarMetinleri } from "./metinler";

/** A setting, or a group of them, that the settings' search can lead to. */
export interface AyarYeri {
  sayfa: CanliSayfa;
  /** As it is written on the page, where it is found again by it. */
  ad: string;
  /** What else it answers to: its page, its group and what is said about it. */
  yer: string;
}

type Satir = string | readonly [ad: string, aciklama: string];

/**
 * Every setting of `sayfalar` by the name it has in the user's language. What
 * a page shows only after something on it was switched on is not listed.
 */
export function useAyarDizini(sayfalar: readonly CanliSayfa[]): AyarYeri[] {
  const m = useAyarMetinleri();
  const g = useGuvenlikMetinleri();
  const bildirim = useBildirimMetinleri();
  const discord = useDiscordMetinleri();
  const dikte = useDikteMetinleri();
  const kayit = useKayitMetinleri();
  const tasima = useTasimaMetinleri();
  const beceri = useBeceriMetinleri();
  const phoenixBeceri = usePhoenixBeceriMetinleri();
  const oneri = useOneriMetinleri();
  const yonlendirme = useYonlendirmeMetinleri();
  const mcp = useMcpMetinleri();
  const eklenti = useEklentiMetinleri();
  const { ayar: ada } = useAdaMetinleri();
  const { ayar: adaSor } = useAdaSorMetinleri();
  const { ayar: ek } = useEkMetinleri();
  const { ayar: sesli } = useSesliMetinleri();
  const ses = useSesMetinleri();
  const vault = useVaultMetinleri();
  const hafiza = useHafizaMetinleri();
  const onceki = useOncekiMetinleri();
  const cam = useCamMetinleri();
  const codex = useCodexIzinMetinleri();
  const politika = usePolitikaMetinleri();
  const bilgisayar = useBilgisayarMetinleri();
  const tarayici = useTarayiciMetinleri();
  const kasa = useKasaMetinleri();
  const resim = useResimMetinleri();
  const kopru = useKopruMetinleri();
  const yerelApi = useYerelApiMetinleri();
  const kapsayici = useKapsayiciMetinleri();
  const webSayfasi = useWebSayfasiMetinleri();
  const bitis = useBitisMetinleri();
  const gozlemci = useGozlemciMetinleri();
  const telefon = useTelefonMetinleri();
  const tetik = useTetikMetinleri();
  const yedek = useYedekMetinleri();
  const komut = useKomutMetinleri();
  const hakkinda = useHakkindaMetinleri();

  const gruplar: Record<CanliSayfa, readonly (readonly [baslik: string, ...Satir[]])[]> = {
    genel: [
      [
        m.uygulama,
        [m.dil, m.arayuzDili],
        m.acilistaBaslat,
        [bildirim.goster, bildirim.aciklama],
        [dikte.dil, dikte.dilAciklama],
        [discord.goster, discord.gosterAciklama],
      ],
      [
        m.oturumlar,
        [kayit.ayar, kayit.ayarAciklama],
        [m.worktree, m.worktreeAciklama],
        [tasima.ayar, tasima.ayarAciklama],
        [tarayici.izle.ayar, tarayici.izle.ayarAciklama],
        [m.oturumGecmisi, m.aktarAciklama],
      ],
    ],
    ajanlar: [],
    kurallar: [],
    komutlar: [
      [phoenixBeceri.baslik],
      [phoenixBeceri.hazirlar],
      [oneri.grup, [oneri.ayar, oneri.ayarAciklama]],
      [beceri.kutuphane],
      [beceri.tarama],
    ],
    hesaplar: [
      [m.bagliAjanlarVeKullanim],
      [m.yerelModeller, [m.otomatikBul, m.otomatikBulAciklama]],
      [
        yonlendirme.baslik,
        [yonlendirme.anahtar, yonlendirme.uyari],
        [yonlendirme.eklerle, yonlendirme.eklerleAciklama],
      ],
      [yonlendirme.kurallar],
      [m.kuraliDene],
      [yonlendirme.yukseltme, [yonlendirme.sor, yonlendirme.sorAciklama]],
      [m.kullanimSinirlari, [m.ayniAnda, m.ayniAndaAciklama]],
    ],
    mcp: [[mcp.sunucular], [mcp.neredeDurur, mcp.tanimlar, mcp.sirlar]],
    eklentiler: [[eklenti.baslik]],
    ada: [
      [
        ada.grup,
        [ada.goster, ada.gosterAciklama],
        [adaSor.ad, adaSor.aciklama],
        ada.neZaman,
        ada.ekran,
        [ada.uzerineGelince, ada.uzerineGelinceAciklama],
        [ada.onay, ada.onayAciklama],
        [ada.paylasim, ada.paylasimAciklama],
        [ada.komut, ada.komutAciklama],
        [ada.tamEkran, ada.tamEkranAciklama],
      ],
      [
        sesli.grup,
        sesli.dinle,
        sesli.dil,
        [sesli.cevap, sesli.cevapAciklama],
        [sesli.sormadan, sesli.sormadanAciklama],
        [sesli.haberVer, sesli.haberVerAciklama],
        [sesli.ses, sesli.sesAciklama],
        [sesli.yer, sesli.yerAciklama],
      ],
      [
        ek.grup,
        [ek.bildirimler, ek.bildirimlerAciklama],
        [ek.pano, ek.panoAciklama],
        [ek.yapilacaklar, ek.yapilacaklarAciklama],
      ],
      [
        ada.karakterGrubu,
        [ada.karakter, ada.karakterAciklama],
        [m.hareketiAzalt, m.sistemAyarinaUyar],
      ],
      [
        ses.grup,
        ...SES_OLAYLARI.map((olay) => ses.olaylar[olay]),
        [ses.ozelZil, ses.ozelZilAciklama],
        ses.duzey,
      ],
    ],
    vault: [
      [
        vault.vault,
        [vault.ayar.kullan, vault.ayar.kullanAciklama],
        [vault.ayar.konum, vault.ayar.konumAciklama],
      ],
      [vault.copKutusu],
    ],
    hafiza: [
      [hafiza.hafiza, hafiza.kullan, onceki.ayar],
      [hafiza.yazim],
      [hafiza.birlestirme, [hafiza.otomatik, hafiza.otomatikAciklama]],
      [hafiza.kayitlar],
      [hafiza.gunluk],
    ],
    gorunum: [
      [m.tema, ...Object.values(m.temalar)],
      [cam.grup, [cam.anahtar, cam.anahtarAciklama]],
      [m.yaziVeYogunluk, m.yaziBoyutu, m.yogunluk, m.kodYaziTipi],
      [
        m.hareket,
        [m.akiciGecisler, m.akiciGecislerAciklama],
        [m.korEfekti, m.korEfektiAciklama],
        [m.hareketiAzalt, m.sistemAyarinaUyar],
      ],
    ],
    guvenlik: [
      [m.izinler, m.kabukKomutlari, m.dosyaYazma, m.komutKurallari],
      ["Codex", codex.neZamanSorsun, codex.nereyeYazabilsin],
      [politika.yuzeyler, politika.izinliSaglayicilar],
      [bilgisayar.baslik, [bilgisayar.ayar, bilgisayar.aciklama]],
      [
        g.yineDeSor,
        [g.sirDosyasi, g.sirDosyasiAciklama],
        [g.sesleZarar, g.sesleZararAciklama],
        [g.sesleArama, g.sesleAramaAciklama],
      ],
      [
        g.kapalilar.baslik,
        ...Object.values(g.kapalilar.turler).map(({ ad, acarsa }) => [ad, acarsa] as const),
      ],
      [kapsayici.baslik, kapsayici.ayar],
      [tarayici.baslik, tarayici.ayar],
      [kasa.baslik],
      [resim.baslik, [resim.ayar, resim.aciklama]],
      [kopru.baslik, kopru.ayar, [kopru.bot, kopru.botNasil], kopru.baslangic, kopru.izinler],
      [yerelApi.baslik, yerelApi.ayar],
      [webSayfasi.baslik, webSayfasi.ayar],
      [bitis.baslik, bitis.ayar, [bitis.adres, bitis.adresAciklama]],
      [gozlemci.baslik, gozlemci.ayar, [gozlemci.model, gozlemci.modelAciklama]],
      [g.kapaliGelir, [g.kaydetmeyeIzinVer, g.kaydetmeyeIzinVerAciklama]],
      [g.guvenlikDenetimi],
      [g.tanilamaPaketi],
    ],
    telefon: [[telefon.baslik, [telefon.ayar, telefon.aciklama]]],
    tetikleyiciler: [
      [tetik.kapi.baslik],
      [tetik.github.baslik, [tetik.github.baslik, tetik.github.aciklama]],
      [tetik.kanca.baslik, [tetik.kanca.baslik, tetik.kanca.aciklama]],
      [tetik.talimat.baslik, [tetik.talimat.baslik, tetik.talimat.aciklama]],
    ],
    yedek: [
      [
        yedek.hedefGrubu,
        yedek.klasor,
        [yedek.depoAdresi, yedek.depoAciklama],
        [yedek.uzakGonder, yedek.uzakAciklama],
      ],
      [
        yedek.koruma,
        [yedek.sirTaramasi, yedek.sirAciklama],
        [yedek.sifreleme, yedek.sifrelemeAciklama],
        yedek.baskaBilgisayar,
      ],
      [yedek.icerik],
    ],
    kisayollar: [...Object.values(komut.gruplar).map((ad) => [ad] as const), [komut.onayKomutlari]],
    hakkinda: [
      [
        m.guncelleme,
        [m.guncellemeler, m.guncellemeleriDenetle],
        [m.acilistaDenetle, m.acilistaDenetleAciklama],
      ],
      [
        hakkinda.giden,
        ...Object.values(hakkinda.gidenler).map(({ ad, aciklama }) => [ad, aciklama] as const),
      ],
      [hakkinda.parcalar],
      [hakkinda.lisanslar, m.kaynakKodu, m.acikKaynak],
    ],
  };

  return sayfalar.flatMap((sayfa) => {
    const yerler = new Map<string, string>([[m.sayfalar[sayfa], m.aciklamalar[sayfa]]]);
    for (const [baslik, ...satirlar] of gruplar[sayfa]) {
      for (const satir of [baslik, ...satirlar]) {
        const [ad, aciklama] = typeof satir === "string" ? [satir, ""] : satir;
        yerler.set(ad, [yerler.get(ad), m.sayfalar[sayfa], baslik, aciklama].join(" "));
      }
    }
    return [...yerler].map(([ad, yer]) => ({ sayfa, ad, yer }));
  });
}

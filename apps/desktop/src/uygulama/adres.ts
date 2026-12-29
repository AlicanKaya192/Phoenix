import { DILLER, type Dil, KAYNAK_DIL } from "../dil/dil";
import { THEMES, type Theme } from "../tema/tema";

export const TASARIM_EKRANLARI = [
  "sohbet",
  "ilk-acilis",
  "baglanti-kartlari",
  "baglanti-koptu",
  "baglanti-durumlari",
  "ajan-menusu",
  "ajan-durumlari",
  "devir-eylem",
  "devir-penceresi",
  "devir-gonderen",
  "devir-alici",
  "devir-sirada",
  "ice-aktarma",
  "arama",
  "pencere-kaplamis",
  "pencere-odak-disi",
  "kuyruk",
  "uyarilar",
  "soru-sir",
  "sohbet-fark",
  "sohbet-fark-riskli",
  "sohbet-noktalar",
  "sohbet-onizleme",
  "sohbet-onizleme-dis",
  "sohbet-terminal",
  "sohbet-terminal-kapat",
  "pencere-menusu",
  "rutinler",
  "rutinler-uyari",
  "rutin-yeni",
  "rutin-tarifler",
  "rutin-tarif-ice-aktar",
  "rutin-yiginlar",
  "sohbet-saatli",
  "sohbet-kota",
  "sohbet-yeni-model",
  "kontrol-odasi",
  "kontrol-odasi-durduruldu",
  "kontrol-odasi-ekip",
  "kontrol-odasi-sistem",
  "kontrol-odasi-kullanim",
  "kontrol-odasi-hiz",
  "ayarlar-genel",
  "ayarlar-dil",
  "ayarlar-arama",
  "ayarlar-dil-almanca",
  "ayarlar-gorunum",
  "ayarlar-hesaplar",
  "ayarlar-hesaplar-uyari",
  "ayarlar-guvenlik",
  "ayarlar-yardim",
  "ayarlar-codex",
  "ayarlar-codex-gevsetilirken",
  "ayarlar-codex-gevsetildi",
  "ayarlar-codex-hic",
  "ayarlar-codex-her-yer",
  "ayarlar-komut-kurallari",
  "ayarlar-hakkinda",
  "ayarlar-cam-kapali",
  "ayarlar-cam-acik",
  "ayarlar-cam-uc",
  "sohbet-cam-sakin",
  "sohbet-cam-acik",
  "yan-yana-gecis",
  "yan-yana-2",
  "yan-yana-4",
  "yan-yana-6",
  "yan-yana-ekle",
  "yan-yana-yeni",
  "yan-yana-dar",
  "yan-yana-cam",
  "oda-harita-cark",
  "oda-harita-secili",
  "oda-harita-bos",
  "ayarlar-kayitli-izinler",
  "ayarlar-denetim",
  "ayarlar-denetim-gevsek",
  "kontrol-odasi-dosyalar",
  "kontrol-odasi-worktree-kaldir",
  "oda-kuyruk-kapali",
  "oda-kuyruk-bolme",
  "oda-kuyruk-onay",
  "ada-durumlar",
  "ada-sor",
  "ada-isaret",
  "ada-sesli",
  "ada-cevap",
  "ayarlar-ada",
  "ayarlar-ada-sesli",
  "ayarlar-ada-yazi",
  "sohbet-tasi",
  "sohbet-tasi-metin",
  "sohbet-tasindi",
  "ayarlar-tasima",
  "vault-notlar",
  "vault-harita",
  "vault-harita-secili",
  "vault-harita-bos",
  "vault-kapali",
  "ayarlar-komutlar",
  "ayarlar-komutlar-duzenle",
  "ayarlar-komutlar-phoenix",
  "ayarlar-ajan-tarayicisi",
  "ayarlar-ajan-tarayicisi-uyari",
  "ayarlar-giris-kasasi",
  "ayarlar-giris-kasasi-uyari",
  "sohbet-doldurma-izni",
  "ayarlar-kapsayici",
  "ayarlar-kapsayici-yok",
  "ayarlar-yerel-api",
  "ayarlar-yerel-api-uyari",
  "ayarlar-telefon",
  "ayarlar-telefon-kod",
  "ayarlar-telefon-dogrula",
  "ayarlar-kopru",
  "ayarlar-kopru-uyari",
  "ayarlar-web-sayfasi",
  "ayarlar-web-sayfasi-uyari",
  "sekme-disarida",
  "sekme-izin",
  "ayarlar-bitis-bildirimi",
  "ayarlar-gozlemci",
  "ayarlar-gozlemci-uyari",
  "sohbet-gozlemci",
  "sohbet-alinti",
  "sohbet-is-kollari",
  "sohbet-belge",
  "sohbet-belge-bicim",
  "ayarlar-vault",
  "ayarlar-vault-cop",
  "ayarlar-vault-obsidian",
  "komut-paleti",
  "ayarlar-kisayollar",
  "ayarlar-sesler-kapali",
  "ayarlar-sesler-acik",
  "ayarlar-mcp",
  "ayarlar-mcp-ekle",
  "ayarlar-mcp-fark",
  "ayarlar-mcp-ice-aktar",
  "ayarlar-mcp-dene",
  "ayarlar-mcp-hesap",
  "sohbet-agac",
  "sohbet-catal",
  "sohbet-kipi",
  "sohbet-projesiz",
  "sohbet-projesiz-sinir",
  "sohbet-kopma",
  "sohbet-surdurulemedi",
  "sohbet-plan",
  "sohbet-plan-degisti",
  "sohbet-plan-paneli",
  "sohbet-plan-yorumu",
  "sohbet-ayar-taslagi",
  "sohbet-ayar-taslagi-disi",
  "sohbet-beceri-onerisi",
  "ayarlar-eklentiler",
  "ayarlar-eklentiler-kur",
  "ayarlar-eklentiler-ac",
  "ayarlar-tetikleyiciler",
  "ayarlar-tetikleyiciler-kanca",
  "ayarlar-tetikleyiciler-uyari",
  "ayarlar-yedek",
  "ayarlar-yedek-geri-yukle",
  "sohbet-onceki",
  "sohbet-tirmanis",
  "sohbet-baglam",
  "sohbet-kayit-sorusu",
  "sohbet-bilgisayar",
  "sohbet-sormadan",
  "ayarlar-bilgisayar",
  "ayarlar-kapali-olanlar",
  "sohbet-ilerleme",
  "sohbet-mini-uygulama-engel",
  "ayarlar-politika",
  "ayarlar-politika-bozuk",
  "ayarlar-hafiza",
  "ayarlar-hafiza-denetim",
  "ayarlar-hafiza-uyari",
  "oda-pano",
  "oda-pano-silme",
  "oda-ekip-odasi",
  "oda-ekip-odasi-lider",
  "oda-ekip-odasi-kapali",
  "ayarlar-yonlendirme",
  "sohbet-yukseltme",
  "ayarlar-ajanlar",
  "ayarlar-roller",
  "ayarlar-kurallar",
  "ayarlar-kurallar-dosyadan",
  "rehber",
] as const;
export type TasarimEkrani = (typeof TASARIM_EKRANLARI)[number];

export interface TasarimKipi {
  ekran: TasarimEkrani;
  tema: Theme;
  dil: Dil;
}

function birindenMi<T extends string>(liste: readonly T[], deger: string | null): deger is T {
  return liste.some((oge) => oge === deger);
}

/** `?isaret` is the window of the marks over the screen. */
export function isaretSayfasiMi(arama: string): boolean {
  return new URLSearchParams(arama).has("isaret");
}

/** `?cevap` is the window of Phoenix's answer over the others. */
export function cevapSayfasiMi(arama: string): boolean {
  return new URLSearchParams(arama).has("cevap");
}

/** `?ada` is the island's own window. */
export function adaSayfasiMi(arama: string): boolean {
  return new URLSearchParams(arama).has("ada");
}

/**
 * `?tasarim=<screen>&tema=<theme>` draws a screen with the design's sample
 * data and no core, so it can be compared with the design side by side. The design is
 * written in Turkish; `&dil=<language>` shows whether another one fits.
 */
export function tasarimKipi(arama: string): TasarimKipi | null {
  const parametreler = new URLSearchParams(arama);
  const ekran = parametreler.get("tasarim");
  if (!birindenMi(TASARIM_EKRANLARI, ekran)) {
    return null;
  }
  const tema = parametreler.get("tema");
  const dil = parametreler.get("dil");
  return {
    ekran,
    tema: birindenMi(THEMES, tema) ? tema : "phoenix",
    dil: birindenMi(DILLER, dil) ? dil : KAYNAK_DIL,
  };
}

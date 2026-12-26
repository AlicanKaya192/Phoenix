/** The texts of Phoenix in a tab of the user's browser; Turkish is the source language. */
export const tr = {
  baslik: "Phoenix'i tarayıcıda aç",
  ayar: "Tarayıcı sekmesine izin ver",
  aciklama:
    "Phoenix'i bu bilgisayardaki tarayıcında bir sekmede kullanırsın. Phoenix açık kalmalıdır.",
  adres: "Yeni sekme",
  adresAciklama: (adres: string) => `${adres} adresinde açılır. Yalnızca bu düğmeyle girilir.`,
  portYok: "Boş port bulunamadı. Kapatıp yeniden aç.",
  ac: "Tarayıcıda aç",
  karar: "Sekme izin verebilsin ve ayar değiştirebilsin",
  kararAciklama:
    "Kapalıyken izin kartlarını ve ayarları yalnızca Phoenix penceresinden cevaplarsın. Açarsan sekmenin başına geçen herkes senin adına izin verebilir.",
  sekmeler: (sayi: number) => `${sayi} sekmeye izin verildi`,
  sekmelerAciklama: "Çıkarılan sekme kapanır; girmek için yeniden açman gerekir.",
  cikar: "Hepsini çıkar",
  uyari: {
    baslik: "Tarayıcı sekmesine izin ver",
    ne: "Açtığın sekme sohbetlerini okur, mesaj yazar ve yeni sohbet başlatır.",
    risk: "Sekmeyi açık bıraktığın sürece bilgisayarın başına geçen herkes sohbetlerini görebilir.",
    koruma: "Koruma",
    korumalar: [
      "Yalnızca 127.0.0.1; ağdaki başka bir cihaz bağlanamaz",
      "Sekme tek kullanımlık bir adresle girer; adres bir dakika geçerlidir",
      "Başka web sayfaları ve programlar giremez",
      "İzinler ve ayarlar, sen açmadıkça Phoenix penceresinde kalır",
    ],
    vazgec: "Vazgeç",
    ac: "Aç",
    kapat: "Kapat",
  },
  okunamadi: "Tarayıcı ayarı okunamadı",
  degismedi: "Tarayıcı ayarı değişmedi",
  acilamadi: "Sekme açılamadı",
  sorun: {
    locked_by_policy: "Bu bilgisayarın politika dosyası buna izin vermiyor.",
    not_open: "Sayfa şu an kapalı. Kapatıp yeniden aç.",
    no_files: "Sayfanın dosyaları bulunamadı. Phoenix'i yeniden başlat.",
  },
  politika: "Politika tarayıcı sekmesini kapatır.",
  denetimKarar: "sekme izin verebilir",
  sekme: {
    penceredeCevapla: "Phoenix penceresinde cevapla",
    pencerede: "Bu, Phoenix penceresinde yapılır.",
    yetki: (yol: string) =>
      `Bu sekme sohbetleri okur ve yazar. İzinleri ve ayarları da buradan kullanmak için Phoenix penceresinde ${yol} sayfasından sekmeye izin ver.`,
    kabuk: "Bilgisayarda pencere açan işler tarayıcıda çalışmaz.",
    kapat: "Kapat",
    disarida: "Bu sekmenin girişi yok",
    disaridaAciklama: (yol: string) =>
      `Phoenix penceresinde ${yol} sayfasına gir ve “Tarayıcıda aç” düğmesine bas. Adres bir kez kullanılır; sekmeyi yenilemek girişini bozmaz.`,
    kopuk: "Phoenix'e ulaşılamıyor",
    kopukAciklama:
      "Phoenix kapanmış ya da tarayıcı erişimi kapatılmış olabilir. Phoenix'i açıp bu sekmeyi oradan yeniden aç.",
  },
};

export type WebSayfasiMetinleri = typeof tr;

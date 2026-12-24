/** The texts of the door for scripts of this computer; Turkish is the source language. */
export const tr = {
  baslik: "Yerel API",
  ayar: "Bu bilgisayardaki betikler Phoenix'e sorabilsin",
  aciklama:
    "Kendi yazdığın bir betik sohbetlerini okur ya da ne olduğunu dinler. Betik sohbet başlatamaz, mesaj yazamaz ve onay veremez.",
  adres: "Adres",
  adresAciklama: "Yalnızca bu bilgisayardan bağlanılır.",
  portYok: "Boş port bulunamadı. Kapatıp yeniden aç.",
  anahtarlar: {
    read: {
      ad: "Okuma anahtarı",
      aciklama: "Sohbetlerin listesini, durumunu ve yazılanları okur.",
    },
    notify: {
      ad: "Bildirim anahtarı",
      aciklama: "Yalnızca bir şey olduğunu duyar; yazılanları görmez.",
    },
  },
  yok: "oluşturulmadı",
  olustur: "Oluştur",
  yenile: "Yenile",
  yenileIpucu: "Yeni anahtar oluşturur; eskisi o an geçersiz olur.",
  kaldir: "Kaldır",
  kopyala: "Kopyala",
  kopyalandi: "Kopyalandı",
  kasa: "Anahtarlar işletim sisteminin anahtarlığında durur.",
  nasil: (baslik: string) => `Betik anahtarı ${baslik} başlığıyla gönderir. Sorabilecekleri:`,
  sorular: {
    status: "kaç ajan çalışıyor, kaçı seni bekliyor",
    sessions: "sohbetler ve durumları",
    messages: "bir sohbette yazılanlar",
    events: "olanları canlı dinleme (bildirim anahtarıyla)",
  },
  sohbetYeri: "sohbet",
  uyari: {
    baslik: "Yerel API'yi aç",
    ne: "Anahtarı bilen her program, bu bilgisayarda çalıştığı sürece Phoenix'e soru sorabilir.",
    risk: "Okuma anahtarını alan bir program bütün sohbetlerini okuyabilir. Anahtarı yalnızca kendi betiklerine ver.",
    koruma: "Koruma",
    korumalar: [
      "Yalnızca 127.0.0.1; ağdaki başka bir cihaz bağlanamaz",
      "Web sayfaları anahtarı bilse de reddedilir",
      "Okuma ve bildirim için ayrı anahtar; sen oluşturmadan ikisi de yoktur",
      "Hiçbir anahtar iş başlatamaz ve onay veremez",
    ],
    vazgec: "Vazgeç",
    ac: "Aç",
    kapat: "Kapat",
  },
  okunamadi: "Yerel API okunamadı",
  degismedi: "Yerel API değişmedi",
  sorun: {
    locked_by_policy: "Bu bilgisayarın politika dosyası buna izin vermiyor.",
    vault_failed: "İşletim sisteminin anahtarlığı cevap vermedi.",
    key_missing: "Bu anahtar artık yok. Yeniden oluştur.",
  },
  politika: "Politika yerel API'yi kapatır.",
  denetimOkur: "okuma anahtarı var",
};

export type YerelApiMetinleri = typeof tr;

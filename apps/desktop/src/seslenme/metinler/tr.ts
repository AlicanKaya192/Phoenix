export const tr = {
  kime: "Kime seslenilsin",
  onaGider: "Son cevap ve yazdığın ona gider",
  onunlaBaslar: "Sohbet onunla başlar",
  hazirDegil: (ad: string) =>
    `${ad} şu an kullanılamıyor. Ayarlar › Hesaplar ve modeller sayfasından bağlayabilirsin.`,
  turSuruyor: "Başka bir ajana seslenmek için bu turun bitmesini bekle.",
  eklerGitmez: "Resimler ve dosyalar başka ajana gitmez. Onları çıkarıp yeniden gönder.",
};

export type SeslenmeMetinleri = typeof tr;

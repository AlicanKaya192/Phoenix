/** Asking on the island: the box itself and its line in the settings. */
export const tr = {
  yerTutucu: "Phoenix'e sor",
  devam: "Devam et",
  gonder: "Sor",
  kapat: "Kapat (Esc)",
  yeni: "Yeni soru",
  secim: (secili: string) => `Yapay zekâ ve model: ${secili}`,
  yer: (secili: string) => `Nerede çalışsın: ${secili}`,
  yerler: "Nerede çalışsın",
  projesiz: "Projesiz",
  projeGerek: (ajan: string) =>
    `${ajan} projesiz çalışamaz: onu bir klasörde tutmanın yolu yok. Phoenix'te bir proje aç ya da başka bir yapay zekâ seç.`,
  kaydedilir: "Vault'a kaydedilir",
  kaydedilmez: "Vault'a kaydedilmez",
  baslamadi: "Sohbet başlatılamadı. Yapay zekânın hazır olduğuna Phoenix'te bak.",
  gitmedi: "Mesaj gitmedi. Yeniden dene ya da sohbette aç.",
  bilgisayarAcik: "Bilgisayarı kullanabilir",
  bilgisayarKapali: "Bilgisayarı kullanamaz",
  bilgisayarOlmadi: "Değiştirilemedi. Nedeni Phoenix'te Ayarlar, Güvenlik bölümünde yazar.",
  ayar: {
    ad: "Ada'dan sor",
    aciklama:
      "Hangi programda olursan ol kısaca basınca yazarak, basılı tutunca konuşarak sorarsın; bırakınca gider ve cevap adada görünür. Mikrofon yalnızca basılı tutarken açıktır. Sohbet Phoenix'te kalır; ekranın gönderilmez.",
    baskasinda: "Bu tuşları başka bir program kullanıyor. Başkasını seç.",
    yok: "Bu sistemde henüz çalışmıyor.",
    adaKapali: "Ada penceresi kapalıyken çalışmaz.",
    tuslar: {
      kapali: "Kapalı",
      ctrl_shift: "Ctrl + Shift + Boşluk",
      alt: "Alt + Boşluk",
      ctrl_alt: "Ctrl + Alt + Boşluk",
    },
  },
};
export type AdaSorMetinleri = typeof tr;

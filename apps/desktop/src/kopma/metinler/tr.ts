/** An agent whose process ended (v5d.py `reconnect`). */
export const tr = {
  kapandi: (ad: string) => `${ad} süreci beklenmedik biçimde kapandı`,
  yenidenBaglandi: (sayi: number) => `Yeniden bağlandı · kayıt eksiksiz, ${sayi} olay`,
  yaridaKaldi: "yarıda kaldı",
  baslik: (sayi: number): string =>
    sayi === 1 ? "Bir araç çağrısı yarıda kaldı" : `${sayi} araç çağrısı yarıda kaldı`,
  seninKararin: (ad: string) => `${ad} · senin kararın`,
  aciklama: (sayi: number): string =>
    sayi === 1
      ? "Süreç kapanırken bu çağrı sürüyordu; ne kadarının bittiği bilinmiyor. Phoenix yarıda kalan çağrıyı kendiliğinden yeniden çalıştırmaz."
      : "Süreç kapanırken bu çağrılar sürüyordu; ne kadarının bittiği bilinmiyor. Phoenix yarıda kalan çağrıları kendiliğinden yeniden çalıştırmaz.",
  yenidenCalistir: "Yeniden çalıştır",
  baskaSoyle: "Hayır, çalıştırma; ne yapacağını ben yazacağım",
  yinelendi: "yeniden çalıştırılması istendi",
  yinelenmedi: "yeniden çalıştırılmadı",
  surdurulemedi: (ad: string) => `${ad} oturumu kaldığı yerden sürdürülemiyor`,
  surdurulemediAciklama:
    "Phoenix bu turda yeniden bağlanamadı. Sohbet kaydı yerinde, hiçbir şey silinmedi. Yeni bir mesaj yazarsan bir kez daha dener.",
  yeniOturum: "Yeni oturum başlat",
};

export type KopmaMetinleri = typeof tr;

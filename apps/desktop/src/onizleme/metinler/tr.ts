import { yonelmeEki } from "../../dil/turkce";

/** The texts of the preview; Turkish is the source language. */
export const tr = {
  onizleme: "Önizleme",
  adres: "Adres",
  yenile: "Yenile",
  kapat: "Önizlemeyi kapat",
  yerel: "yerel",
  dis: "dış",
  kip: "Önizleme kipi",
  gezin: "Gezin",
  tasarim: "Tasarım",
  bosBaslik: "Sunucunun adresini yaz",
  bosAciklama:
    "Yalnızca bu bilgisayardaki sayfalar sormadan açılır. Sayfanın kendi içine dışarıdan yükledikleri (yazı tipi, resim) sorulmaz.",
  /** Under the page while the user shows what is to change. */
  araclar: {
    ad: "İşaretleme araçları",
    sec: "Öğe seç",
    pen: "Kalem",
    box: "Kare",
    text: "Yazı ekle",
    geriAl: "Son çizileni geri al",
    temizle: "Çizilenleri temizle",
    secIpucu: "Sayfada bir öğeye tıkla.",
    cizIpucu: "Sayfanın üstüne çiz; görüntüsü mesajınla gider.",
    resimsiz: "Yerel modeller görüntü alamaz; öğe seçebilirsin.",
  },
  resimleGider: "Yazdığın mesaj olarak, sayfanın çizdiğin hâlinin görüntüsüyle gider.",
  goruntuYok: "Sayfanın görüntüsü alınamadı. Çizdiklerin duruyor.",
  secilen: "Seçilen öğe",
  disMetin: "dışarıdan gelen metin · ajana veri olarak gider",
  istek: "Ne değişsin?",
  nasilGider: "Yazdığın mesaj olarak, öğenin metni veri olarak gider.",
  sohbetYok: "Göndermek için bir sohbet aç.",
  ayri: "Önizleme ayrı çalışır; Phoenix'in dosyalarına ve yetkilerine erişemez.",
  disBaslik: "Dış adres açılsın mı?",
  disAciklama: "Önizleme bu bilgisayarın dışındaki bir adrese gidiyor:",
  disUyari:
    "Site, ziyaretini ve bu bilgisayarın IP adresini görür. İzin yalnızca bu site ve bu önizleme için geçerlidir.",
  vazgec: "Vazgeç",
  ac: "Aç",
  politikaKapali: "Bu bilgisayarın politika dosyası dış adresleri kapatıyor.",
  acilmaz:
    "Bu adres önizlemede açılmaz. Yalnızca http ve https sayfaları açılır; Phoenix'in kendi adresleri açılmaz.",
  acilamadi: "Önizleme açılamadı.",
  gonderilemedi: "Mesaj gönderilemedi. Yazdıkların duruyor.",
  anlat: (ajan: string | null) =>
    ajan === null ? "Ajana anlat" : `${ajan}${yonelmeEki(ajan)} anlat`,
};

export type OnizlemeMetinleri = typeof tr;

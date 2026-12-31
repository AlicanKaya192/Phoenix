/** The texts of what an agent shows to set Phoenix up; Turkish is the source language. */
export const tr = {
  ekleme: "Ekleme",
  eklendi: "eklendi",
  eklenmedi: "eklenmedi",
  ajan: {
    baslik: (ad: string) => `Ajan önerisi: ${ad}`,
    model: "Modeli",
    yetkiler: "Yetkileri",
    sec: "Modelini ve yetkilerini buradan seç; sonra Ayarlar › Ajanlar'dan da değiştirirsin.",
    nerede: "Ayarlar › Ajanlar'da duruyor; oradan değiştirebilir ya da silebilirsin.",
    roluAc: "Tanıtımın tamamını gör",
    roluKapat: "Tanıtımı kapat",
    ekle: "Ekle",
    eklenemedi: "Ajan eklenmedi",
    adAlinmis: "Bu adda bir ajanın zaten var.",
  },
  kaynak: {
    baslik: "GitHub'daki beceriler",
    sor: "Ajan bu adresteki becerilere bakmak istiyor. Sen Bak demeden Phoenix oraya bağlanmaz.",
    bak: "Bak",
    bakma: "Bakma",
    yenidenBak: "Yeniden bak",
    bakiliyor: "Phoenix bu adresteki becerilere bakıyor…",
    uyari:
      "Bunları başkaları yazdı ve kimse denetlemedi. Ajanlar eklediğin becerinin metnine uyar; önce metnini oku.",
    yok: "Bu adreste beceri yok.",
    ulasilamadi: "Adrese ulaşılamadı. Depo herkese açık olmalı; bağlantını da denetle.",
    zatenVar: "zaten var",
    gosterilemiyor:
      "Metninin bir kısmı burada olduğu gibi görünmüyor: gizlenmiş bir örnek parola ya da görünmeyen karakter olabilir. İstersen yine de ekle.",
    disarida: (n: number) =>
      `${n.toLocaleString("tr")} beceri daha var ama burada gösterilmiyor. Ajandan alt klasörünü iste.`,
    secilenleriEkle: "Seçilenleri ekle",
    eklenenler: (adlar: string) => `Eklenen: ${adlar}. Yeni başlayan sohbetlerde kullanılır.`,
    eklenemedi: "Eklenmeyenler var",
    yapilamadi: "Yapılamadı",
  },
};

export type KurulumMetinleri = typeof tr;

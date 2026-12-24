/** The texts of the watcher; Turkish is the source language. */
export const tr = {
  baslik: "Gözlemci ajan",
  ayar: "Araç çağrılarını ikinci bir model izlesin",
  aciklama: "Şüpheli bir şey görürse sohbete uyarı yazar.",
  modelYok: "Önce bir model seç.",
  model: "Model",
  modelAciklama:
    "Yerel modelde hiçbir şey bilgisayardan çıkmaz. Codex ve Gemini araçsız sorulamadığı için seçilemez.",
  yerelYok: "Ayarlar'da bir yerel model açarsan burada da görünür.",
  claude: "Claude Haiku",
  not: "Yalnızca uyarır: izin vermez, komutu durdurmaz. Modele son mesajlar ve araç çağrıları gider; sırlar gizlenir, araçların çıktısı gitmez.",
  sinir: "Claude günde en çok 200 kez sorulur.",
  politika: "Politika gözlemciyi kapatır.",
  degismedi: "Gözlemci değişmedi",
  okunamadi: "Gözlemci okunamadı",
  sorun: {
    no_model: "Önce bir model seç.",
    model_not_allowed: "Bu model açık değil ya da sağlayıcısına izin verilmiyor.",
    locked_by_policy: "Bu bilgisayarın politika dosyası buna izin vermiyor.",
  },
  uyari: {
    baslik: "Gözlemci Claude ile açılsın mı?",
    ne: "Ajanlar çalışırken Claude Haiku ne yaptıklarına bakar ve seni uyarır.",
    risk: "Araç çağrıları ve son mesajlar ayrı bir modele gönderilir. Codex ve Gemini sohbetleri de buna dahildir; kullanım Claude hesabından düşer.",
    koruma: "Koruma",
    korumalar: [
      "Metin önce sır taramasından geçer.",
      "Araçların çıktısı gönderilmez; çağrılardaki uzun metin kesilir.",
      "Gözlemci izin veremez ve hiçbir şeyi durduramaz.",
    ],
    vazgec: "Vazgeç",
    ac: "Yine de aç",
    kapat: "Kapat",
  },
  kart: "Gözlemci uyarısı",
  kartNotu: (model: string) => `${model} · yalnızca uyarı, iş durdurulmadı`,
  bakamadi: {
    no_answer: "Gözlemci bu işe bakamadı: modelden okunabilir cevap gelmedi.",
    day_limit: "Gözlemci bu işe bakamadı: Claude'un bugünkü 200 bakışı doldu.",
    model_gone: "Gözlemci bu işe bakamadı: seçilen yerel model artık açık değil.",
  },
};

export type GozlemciMetinleri = typeof tr;

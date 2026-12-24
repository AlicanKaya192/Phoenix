export const tr = {
  baslik: "Ekran görüntüsü",
  ayar: "Mesaja ekran görüntüsü ekle",
  aciklama: "Yazma kutusunda bir düğme çıkar; seçtiğin tek pencerenin görüntüsü mesaja eklenir.",
  uyari:
    "Yakalanan pencerede görünen sırlar ajana gidebilir. Görüntüyü önce sen görürsün, göndermeden hiçbir ajana gitmez; Phoenix de saklamaz.",
  ekle: "Ekran görüntüsü ekle",
  pencereler: "Hangi pencere?",
  bakiliyor: "Pencerelere bakılıyor…",
  pencereYok: "Görüntüsü alınabilecek açık pencere yok.",
  desteklenmiyor: "Bu sistemde henüz ekran görüntüsü alınamıyor.",
  alinamadi: "Bu pencerenin görüntüsü alınamadı. Açık ve küçültülmemiş olduğundan emin ol.",
  yerelOlmaz: "Yerel modellere resim gönderilemiyor.",
  buyut: "Büyük göster",
  cikar: "Çıkar",
  onizleme: "Ajana gidecek görüntü",
  kapat: "Kapat",
  gonderilmedi: "Görüntü artık yerinde değil, mesaj gönderilmedi. Görüntüyü çıkarıp yeniden ekle.",
  dolu: "Bir mesaja en çok 4 görüntü eklenir.",
  gonderilen: (n: number) => `${n} ekran görüntüsü`,
};

export type ResimMetinleri = typeof tr;

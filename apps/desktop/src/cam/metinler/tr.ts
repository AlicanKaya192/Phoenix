/** The texts of the background picture and the glass; Turkish is the source language. */
export const tr = {
  grup: "Arka plan ve cam",
  anahtar: "Arka plan görseli ve cam",
  anahtarAciklama:
    "Pencerenin arkasına bir görsel koyar; sohbet ve kenar çubuğu buzlu cam olur. Kapalı gelir.",
  saydamlikAzaltilmis: "Sisteminde saydamlık azaltıldığı için cam şu an uygulanmıyor.",
  onizleme: "Önizleme",
  ornek: {
    oturumlar: "Oturumlar",
    seciliOturum: "Geri tuşu derse dönerken",
    ikinciOturum: "Canlı şema: SQL dersleri",
    ucuncuOturum: "CHANGELOG 2.1.1 taslağı",
    anaMetin: "Ana metin camın üstünde böyle görünür",
    ikincilMetin: "İkincil metin: saat, ipucu ve durum satırları",
    opak: "Kod, fark ve onay kutuları opak kalır",
    yaz: "Phoenix'e yaz",
  },
  okunurluk: "Okunurluk",
  okunurlukNotu: "seçili görselin en zor noktasında",
  anaMetin: "Ana metin",
  ikincilMetin: "İkincil metin",
  esik: (oran: string) => `En az ${oran} gerekir (WCAG AA); en düşük örtü buna göre hesaplanır.`,
  gorsel: "Görsel",
  gorselNotu: "bilgisayarından; internete gönderilmez",
  manzaralar: { "kor-vadisi": "Kor vadisi", "ogle-yaylasi": "Öğle yaylası" },
  dosyadanSec: "Dosyadan seç",
  bulunamadi: (dosya: string) => `${dosya} bulunamadı`,
  acilamadi: (dosya: string) => `${dosya} açılamadı`,
  ortuCekildi: {
    karsit: "Bu görselde çok açık ve çok koyu yerler var.",
    diger: "Bu görsel daha yüksek örtü istiyor.",
    sonuc: (taban: string) =>
      `Örtü ${taban} değerinin altına inerse ikincil metin okunmaz; en düşük örtü yükseltildi ve örtü ona çekildi.`,
  },
  dosyaSorunlari: {
    missing: { baslik: "Seçtiğin dosya yerinde yok.", aciklama: "" },
    unreadable: { baslik: "Görsel açılamadı.", aciklama: "Dosya bozuk ya da okunamıyor." },
    too_large: { baslik: "Görsel çok büyük.", aciklama: "En çok 20 MB ve 64 megapiksel olabilir." },
    unsupported: {
      baslik: "Bu dosya kullanılamaz.",
      aciklama: "Yalnızca PNG, JPEG ve WebP görselleri açılır.",
    },
    failed: { baslik: "Görsel alınamadı.", aciklama: "Phoenix dosyaya ulaşamadı." },
  },
  hazirDonuldu: "Hazır görsele dönüldü.",
  yenidenSec: "Yeniden seç",
  ortu: "Örtü",
  ortuNotu: "düşük değer görseli daha çok gösterir",
  taban: (yuzde: string) => `taban ${yuzde}`,
  bulaniklik: "Bulanıklık",
  camNerede: "Cam nerede",
  yer: { hepsi: "Sohbet ve kenar çubuğu", kenar: "Yalnızca kenar çubuğu" },
  dip: "Kod, fark, onay kutusu ve yazı kutusu her zaman opak kalır. En düşük örtü, seçtiğin görselin en açık ve en koyu yerine göre hesaplanır; altına inilemez.",
};

export type CamMetinleri = typeof tr;

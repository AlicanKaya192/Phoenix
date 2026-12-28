export const tr = {
  menu: "Ajan ve model",
  hazir: "hazır",
  denenmemis: "hazır · sürüm denenmemiş",
  giris: "giriş gerekiyor",
  kuruluDegil: "kurulu değil",
  surumEski: "sürüm desteklenmiyor",
  model: (n: number) => `${n} model`,
  varsayilan: "varsayılan",
  varsayilanModel: "Varsayılan model",
  kendisiSecer: (cli: string) => `${cli} kendi seçer`,
  cipVarsayilan: (ajan: string) => `${ajan} · varsayılan model`,
  yenile: "Listeyi yenile",
  yukleniyor: (cli: string) => `${cli} model listesini veriyor`,
  listeYok: "liste yok",
  alinamadi: "Model listesi alınamadı",
  alinamadiAciklama: (cli: string) => `${cli} listeyi vermedi. Varsayılan modelle başlayabilirsin.`,
  yenileniyor: "liste yenileniyor",
  yenilenemedi: "liste yenilenemedi",
  caba: "Çaba",
  cabaAciklama:
    "Daha yüksek çaba daha kapsamlı yanıt verir, ancak daha uzun sürer ve kullanım sınırını daha hızlı tüketir.",
  cokHarcar: "çok kullanır",
  dahaFazla: "Daha fazla model",
  geri: "Geri",
  degistirilemedi: "Model değiştirilemedi; sohbet eskisiyle sürüyor.",
  /** For an agent the chat was not begun with. */
  baska: {
    baslik: (ad: string) => `Bu sohbet ${ad} ile sürüyor`,
    tasinir: (ad: string) => `Konuşma ${ad} tarafına taşınır; önce ne gideceğini görürsün.`,
    kapali: (ad: string) =>
      `Bu sohbeti ${ad} ile sürdürmek için sohbet taşıma açık olmalı; şu an kapalı.`,
    tasinmaz: (ad: string) => `Projesiz bir sohbet ${ad} tarafına taşınamaz.`,
    tasi: (ad: string) => `${ad} ile sürdür`,
    ayar: "Ayarı aç",
    yeni: (ad: string) => `${ad} ile yeni sohbet`,
  },
  /** Above a chat, once an agent goes on with another model by itself. */
  yeniModel: {
    cikti: (model: string) => `Yeni model çıktı: ${model}`,
    degisti: (model: string) => `Varsayılan model değişti: ${model}`,
    aciklama: (ajan: string, eski: string) =>
      `Yeni ${ajan} sohbetleri artık bununla açılıyor. Önceki: ${eski}`,
    kapat: "Uyarıyı kapat",
  },
  cabaVarsayilan: "Varsayılan",
  /** Which agent uses which of them stands in `cabalar.ts`. */
  cabalar: {
    none: "Kapalı",
    minimal: "En az",
    light: "Hafif",
    low: "Düşük",
    medium: "Orta",
    high: "Yüksek",
    extra: "Ekstra",
    extraHigh: "Ekstra yüksek",
    max: "Maksimum",
    ultra: "Ultra",
  },
};

export type SecimMetinleri = typeof tr;

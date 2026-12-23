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
  cabaVarsayilan: "Varsayılan",
  /** The CLIs' own words for how hard a model works. */
  cabalar: {
    none: "Kapalı",
    minimal: "En az",
    low: "Düşük",
    medium: "Orta",
    high: "Yüksek",
    xhigh: "Ekstra yüksek",
    max: "Maksimum",
  },
};

export type SecimMetinleri = typeof tr;

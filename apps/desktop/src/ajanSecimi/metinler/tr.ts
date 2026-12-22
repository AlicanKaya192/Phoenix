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
  gez: "gez",
  sutun: "ajan / model",
  sec: "seç",
  kapat: "kapat",
};

export type SecimMetinleri = typeof tr;

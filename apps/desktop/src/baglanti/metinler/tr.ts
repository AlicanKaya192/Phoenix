import { ilgiEki } from "../../dil/turkce";

export const tr = {
  ilkBaslik: "Başlamak için bir ajan bağla",
  baslik: "Bir ajan bağla",
  kopukBaslik: "Şu an bağlı ajan yok",
  kopukAciklama: "Oturumların duruyor. Bir ajan bağlanınca kaldığın yerden sürdürürsün.",
  hazir: "Hazır",
  girisGerekli: "Giriş gerekli",
  kuruluDegil: "Kurulu değil",
  desteklenmiyor: "Sürüm desteklenmiyor",
  denenmemis: "Sürüm denenmemiş",
  pathteYok: "PATH içinde yok",
  girisYapildi: "giriş yapıldı",
  hazirMetni: "Bağlandı. Kullanım bilgisi ilk mesajının cevabıyla kenar çubuğuna gelir.",
  girisMetni: (urun: string) =>
    `Giriş, ${urun}${ilgiEki(urun)} kendi ekranında yapılır. Bitince kart kendiliğinden yenilenir.`,
  yokMetni:
    "Bu bilgisayarda bulunamadı. Phoenix kendiliğinden kurmaz; kurulum sayfasını tarayıcında açar.",
  eskiMetni: (kurulu: string, enAz: string) =>
    `Kurulu ${kurulu}, gereken en az ${enAz}. CLI güncellenmeden oturum başlatılmaz.`,
  yeniMetni: (denenen: string) =>
    `Denenen en yeni sürüm ${denenen}. Bağlanır; tanınmayan bir izin isteği gelirse oturum durur.`,
  basla: (ad: string) => `${ad} ile başla`,
  nasilGuncellerim: "Nasıl güncellerim",
  uyariylaBaglan: "Uyarıyla bağlan",
  yerTutucu: "Yazmak için önce bir ajan bağla",
  ipucu: (proje: string) => `${proje} · izin: her seferinde sor`,
  ajanBagliDegil: "Ajan bağlı değil",
  /** The sidebar's agent count and account line while no agent is connected. */
  hazirYok: "0 hazır",
  bagliAjanYok: "bağlı ajan yok",
};

export type BaglantiMetinleri = typeof tr;

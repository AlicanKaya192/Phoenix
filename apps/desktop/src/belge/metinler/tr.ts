import { yonelmeEki } from "../../dil/turkce";

/** The document beside the chat, the comment on a part of it and the edge of its panel. */
export const tr = {
  yorum: "Yorumun",
  yerTutucu: "Burada ne değişsin?",
  gonder: (ajan: string) => `${ajan}${yonelmeEki(ajan)} gönder`,
  vazgec: "Vazgeç",
  gitmedi: "Yorum gönderilemedi. Yazdığın burada duruyor.",
  modelSonra: "Ajan çalışıyor: başka bir model sıradaki turda başlar.",
  ipucu: "Bir yere tıkla, ne değişeceğini yaz; yalnızca orası değişir.",
  duzenlemeIpucu: "Bir yere tıkla: biçimini elle değiştir ya da ne değişeceğini yaz.",
  kaydedilmedi: "Değişiklik kaydedilmedi: belge bu arada değişti. Aşağıdaki son hâli.",
  bicim: "Biçim",
  bicimler: { kalin: "Kalın", italik: "İtalik", baslik: "Başlık", liste: "Liste" },
  baglanti: "Bağlantı",
  adres: "Bağlantının adresi",
  baglantiYap: "Bağlantıyı koy",
  genislik: "Panel genişliği",
  genislikIpucu: "Sürükleyerek genişliği ayarla, çift tıklayarak ilk hâline döndür",
};

export type BelgeMetinleri = typeof tr;

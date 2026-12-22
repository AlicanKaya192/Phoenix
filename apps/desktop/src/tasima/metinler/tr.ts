import { ayrilmaEki, yonelmeEki } from "../../dil/turkce";

const BIN = 1_000;

/** Turkish says the thousands as a word: 8 bin. */
const binlerle = (sayi: number) => (sayi >= BIN ? `${Math.round(sayi / BIN)} bin` : String(sayi));

export const tr = {
  ayar: "Sohbeti başka sağlayıcıya taşıma",
  ayarAciklama:
    "Açıkken Claude'daki bir sohbeti Codex'e, Codex'tekini Claude'a taşıyabilirsin. Gidecek metni her seferinde önce görürsün.",
  acBasligi: "Sohbet taşımayı aç",
  /** Said before the setting is turned on and again on every preview. */
  uyari: "Seçilen sohbet geçmişi başka sağlayıcının servisine gönderilir.",
  koruma: "Koruma",
  korumaOnay: "Gidecek metni görüp onaylamadan hiçbir şey gönderilmez",
  korumaSir: "Anahtar ve parola biçimli metinler önce maskelenir",
  korumaIz: "Akıl yürütme izi ve araç çıktıları hiç gitmez",
  ac: "Aç",
  iptal: "İptal",
  kapat: "Kapat",
  baslik: (ad: string) => `Sohbeti ${ad}${yonelmeEki(ad)} taşı`,
  kapaliGelir: "Bu özellik Ayarlar'da kapalı gelir",
  hazirlaniyor: "Gidecek metin hazırlanıyor…",
  gidecekler: "Gidecekler",
  tamMetin: "Gidecek metnin tamamı",
  sen: "Sen",
  mesajDaha: (sayi: number) => `${sayi} mesaj daha`,
  tamaminiGoster: "Tamamını göster",
  dahaAz: "Daha az göster",
  toplam: (mesaj: number, token: number) => `${mesaj} mesaj · yaklaşık ${binlerle(token)} token`,
  sirTaramasi: "Sır taraması",
  maskelendi: (satir: number) => `${satir} satır maskelendi: anahtar biçimli metin`,
  sirYok: "maskelenecek satır bulunmadı",
  uzunSohbet: "Sohbet uzun",
  disaridaKalan: (sayi: number) => `en eski ${sayi} mesaj gitmiyor`,
  kisaltilan: (sayi: number) => `${sayi} uzun mesajın yalnızca başı gidiyor`,
  tasinmayanlar:
    "Akıl yürütme izi ve araç durumu taşınmaz; hangi aracın neyle çalıştığı tek satırla yazılır.",
  tasi: "Taşı",
  tasiniyor: "Taşınıyor…",
  degisti: "Sohbet bu arada değişti, hiçbir şey gönderilmedi. Metin yenilendi; yeniden bak.",
  hazirlanamadi: "Gidecek metin hazırlanamadı. Hiçbir şey gönderilmedi.",
  baslatilamadi: (ad: string) => `${ad} başlatılamadı. Hiçbir şey gönderilmedi.`,
  gelen: (ad: string) => `${ad}${ayrilmaEki(ad)} taşınan sohbet`,
  araclar: (ad: string) => `${ad} · araçlar`,
  eskisiDuruyor: "Önceki sohbet olduğu gibi duruyor; bu, taşınan kopyası.",
};

export type TasimaMetinleri = typeof tr;

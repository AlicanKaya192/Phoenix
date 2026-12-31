/** Bringing in the chats of other programs; Turkish is the source language. */
export const tr = {
  baslik: "Başka uygulamalardan sohbet aktar",
  nereden: "Nereden",
  dosyadan: "ChatGPT ve claude.ai",
  ara: "Başlık ya da projede ara",
  sohbet: (n: number) => `${n} sohbet`,
  mesaj: (n: number) => `${n} mesaj`,
  adsiz: "Adsız sohbet",
  projesiz: "Projesiz",
  projeninHepsi: (ad: string) => `${ad}: bütün sohbetler`,
  /** Of a chat that goes on in Phoenix already. */
  hepsi: "Hepsi",
  burada: "Phoenix'te",
  okunuyor: "Sohbetler okunuyor…",
  yok: (ad: string) => `Bu bilgisayarda aktarılacak ${ad} sohbeti yok.`,
  dosyaAnlat:
    "Bu sohbetler bilgisayarında değil, hesabında durur. Verilerini dışa aktar (ChatGPT: Ayarlar, Veri kontrolleri; claude.ai: Ayarlar, Gizlilik). E-postayla gelen ZIP dosyasını aç ve çıkan klasörü seç.",
  klasorSec: "Klasör seç",
  baskaKlasor: "Başka klasör seç",
  dosyaSorunu: {
    no_chats: "Bu klasörde sohbet bulunamadı. İçinde conversations.json dosyası olmalı.",
    too_large: "Bu dosya okunamayacak kadar büyük.",
    unreadable: "Klasör okunamadı.",
  },
  /** What becomes of a chat, and how it goes on. */
  nasilSurer: {
    claude: "Sohbet kopyalanır, aslı yerinde kalır. Yazdığında Claude kaldığı yerden sürdürür.",
    codex: "Sohbet kopyalanır, aslı yerinde kalır. Yazdığında Codex kaldığı yerden sürdürür.",
    gemini:
      "Sohbet kopyalanır, aslı yerinde kalır. Yazdığında konuşmanın metni Gemini'ye verilir ve oradan sürer.",
    dosya:
      "ChatGPT sohbetleri Codex ile, claude.ai sohbetleri Claude ile sürer. Yazdığında konuşmanın metni ajana verilir.",
  },
  secili: (n: number) => `${n} seçili`,
  vazgec: "İptal",
  aktar: "Aktar",
  aktariliyor: "Aktarılıyor…",
  eksik: (n: number) => `${n} sohbet okunamadı; ötekiler aktarıldı.`,
  olmadi: "Aktarılamadı. Yeniden dene.",
  aktarildi: (ad: string) => `Bu sohbet ${ad} uygulamasından aktarıldı`,
  asliDuruyor: "Asıl sohbet yerinde ve değişmeden duruyor.",
  kapat: "Kapat",
};

export type AktarmaMetinleri = typeof tr;

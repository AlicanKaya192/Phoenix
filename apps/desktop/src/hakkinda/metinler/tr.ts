/** The page about Phoenix itself: what leaves the computer, and whose work is in it. */
export const tr = {
  ne: "Claude, Codex ve Gemini'yi kendi hesabınla tek pencerede çalıştırır.",
  kopyala: "Sürüm bilgisini kopyala",
  kopyalandi: "Kopyalandı",
  kopyalanamadi: "Kopyalanamadı",
  giden: "İnternete ne gider",
  gidenler: {
    phoenix: {
      ad: "Phoenix'in kendisi",
      aciklama:
        "Kullanım verisi ya da çökme raporu göndermez. Phoenix'in verini toplayan bir sunucusu yoktur.",
    },
    surum: {
      ad: "Yeni sürüm denetimi",
      aciklama:
        "Yeni sürüm var mı diye github.com'a bakar, seninle ilgili bir şey göndermez. Bu sayfadan kapatılır.",
    },
    ajan: {
      ad: "Ajana yazdıkların",
      aciklama:
        "Mesajın, eklediğin dosyalar ve ajanın okudukları seçtiğin ajanın hizmetine gider: Claude için Anthropic, Codex için OpenAI, Gemini için Google. Bu bilgisayardaki bir modelle çalışırsan bunlar dışarı çıkmaz.",
    },
    ses: {
      ad: "Sesin",
      aciklama:
        "Bu bilgisayarda yazıya çevrilir, ses kaydı tutulmaz. Söylediğinin yazısı, ajana yazdığın bir mesaj gibi gider.",
    },
    hava: {
      ad: "Hava durumu",
      aciklama: "Sesle sorunca şehrin adı, yeri ve gün open-meteo.com'a gider.",
    },
    model: {
      ad: "Ses modelleri",
      aciklama:
        "Sen indirince huggingface.co'dan iner. Bir kez indikten sonra internetsiz çalışır.",
    },
    beceri: {
      ad: "Beceri arama",
      aciklama: "GitHub'da beceri ararsan yazdığın söz github.com'a gider.",
    },
    telegram: {
      ad: "Telegram",
      aciklama: "Bağlarsan botunla yazışman Telegram üzerinden geçer. Kapalı gelir.",
    },
    discord: {
      ad: "Discord",
      aciklama:
        "Açarsan profilinde Phoenix kullandığın ve kaç ajanın çalıştığı görünür. Proje adı ve mesajlar gitmez.",
    },
    telefon: {
      ad: "Telefonun",
      aciklama: "Bu bilgisayara aynı ağda doğrudan bağlanır, arada sunucu yoktur.",
    },
  },
  parcalar: "Ses ve hava durumu",
  parcalarNot: "Ses modelleri büyük kurulum dosyasında hazır gelir; küçüğünde sen isteyince iner.",
  whisper: "Konuşmanı yazıya çevirir.",
  supertonic:
    "Phoenix'in sesi. Yapay zekâyla üretilir; gerçek bir kişinin sesiymiş gibi sunulamaz.",
  ema: "Türkçe kadın sesi. Yapay zekâyla tasarlandı, gerçek bir kişinin sesi değildir.",
  hava_verisi: "Hava durumu verisi.",
  sayfasi: (ad: string) => `${ad} sayfasını aç`,
  lisanslar: "Lisanslar",
  kaynakAciklama: "Phoenix'in GitHub sayfası açılır.",
  paketAciklama: (sayi: number) => `İçindeki ${sayi} paket ve başka projelerden alınan kodlar.`,
  paketler: (sayi: number) => `Paketler (${sayi})`,
  alinan: "Alınan kodlar",
  ara: "Paket ya da lisans ara",
  paketYok: "Bu adla bir paket yok.",
  kapat: "Kapat",
};

export type HakkindaMetinleri = typeof tr;

/** The texts for the browser of the agents; Turkish is the source language. */
export const tr = {
  baslik: "Ajan tarayıcısı",
  ayar: "Ajanlar kendi tarayıcısında gezinebilsin",
  aciklama:
    "Claude, Codex ve Gemini, izin verdiğin siteleri görünmeyen, her seferinde boş açılan bir tarayıcıda açar. Açık sohbetlerde sonraki mesajından başlar; Codex'te yalnızca yeni sohbetlerde geçerlidir.",
  programYok: "Bunun için bu bilgisayarda Microsoft Edge ya da Google Chrome gerekir.",
  program: (ad: string) => `${ad} kullanılır.`,
  siteler: "Sormadan gidilen siteler",
  sitelerAciklama:
    "Buradaki sitelere ajan sormadan gider. Yalnızca yazdığın ad geçerlidir, alt adları değil.",
  siteYok: "Henüz site yok.",
  siteAdi: "Site adı",
  ekle: "Ekle",
  kaldir: "Kaldır",
  siteyiKaldir: (site: string) => `${site}: kaldır`,
  sorulur: "Her yeni site sorulur",
  sorulurAciklama:
    "Listede olmayan siteye gitmeden önce, her sohbette bir kez. Kapalıyken yalnızca bu bilgisayardaki ve ağındaki adresler sorulur.",
  cerez: "Çerezlere ve sitelerin kayıtlarına erişim",
  cerezAciklama: "Ajan bunları okuyamaz. Tarayıcı kapanınca hepsi silinir.",
  gizli: "Parola, kod ve ödeme alanlarına yazma",
  gizliAciklama: "Açıkken her seferinde sana sorulur; ajanın yazdığı, sohbetin kaydında görünür.",
  sure: "Tarayıcı en çok ne kadar açık kalsın",
  sureAciklama: "Aynı anda en çok 3 sohbetin tarayıcısı açık olur.",
  dakika: (sayi: number) => `${sayi} dk`,
  acikOlanlar: (sayi: number) => `Şu an açık: ${sayi}`,
  bosSayfa: "boş sayfa",
  kapanir: (saat: string) => `En geç ${saat} kapanır`,
  kapat: "Kapat",
  uyari: {
    baslik: "Ajan tarayıcısını aç",
    risk: "Ajan web sayfalarındaki metne göre hareket edebilir; kötü niyetli bir sayfa onu yanlış yönlendirebilir.",
    koruma: "Koruma",
    korumalar: [
      "Yalnızca izin verdiğin siteler",
      "Sayfa metni veri sayılır, komut olmaz",
      "Çerezler okunmaz; parola ve ödeme alanlarına yazma sen açmadıkça kapalı",
    ],
    ac: "Aç",
  },
  okunamadi: "Ajan tarayıcısı ayarı okunamadı",
  degismedi: "Ajan tarayıcısı ayarı değişmedi",
  redler: {
    locked_by_policy: "Bu bilgisayarın politika dosyası buna izin vermiyor.",
    no_browser: "Bu bilgisayarda Edge ya da Chrome bulunamadı.",
    bad_site: "Bir site adı yaz, örneğin docs.python.org.",
    too_many: "Liste dolu. Önce birini kaldır.",
    bad_minutes: "Bu süre seçilemez.",
  },
  politika: "Politika ajan tarayıcısını kapatır.",
  denetim: (sayi: number) => `${sayi} site sormadan açılır`,
  kart: {
    fill: (ajan: string, site: string) =>
      `${ajan}, ${site} sitesindeki giriş formunu doldurmak istiyor`,
    open: (ajan: string, site: string) => `${ajan}, ${site} sitesine gitmek istiyor`,
    click: (ajan: string, site: string) => `${ajan}, ${site} sitesinde tıklamak istiyor`,
    write: (ajan: string, site: string) => `${ajan}, ${site} sitesine yazıp göndermek istiyor`,
  },
  acmaNotu: "Evet dersen bu sohbet, tarayıcısı kapanana kadar bu siteye yeniden sormadan gider.",
  yazilacak: "Yazılacaklar",
  sayfaninAdi: "Sayfanın verdiği ad:",
  adYok: "Sayfa buranın adını vermiyor.",
  adimlar: {
    fill: "giriş formunu doldurdu",
    open: "siteyi açtı",
    look: "sayfaya baktı",
    click: "tıkladı",
    write: "yazdı",
    scroll: "kaydırdı",
    close: "tarayıcıyı kapattı",
  },
  /** The page beside the chat the user watches the agent on. */
  izle: {
    baslik: "Ajanın tarayıcısı",
    kapat: "Kapat",
    bekliyor: "Sayfa bekleniyor…",
    kapali: "Ajan şu an tarayıcı kullanmıyor.",
    kapandi: "Tarayıcı kapandı; son görünen sayfa.",
    yalnizBakilir: "Ajanın gördüğü sayfa. Yalnızca izlenir.",
    sayfa: (site: string) => `Ajanın açtığı sayfa: ${site}`,
    ayar: "Ajanın açtığı sayfa sağda görünsün",
    ayarAciklama:
      "Ajan bir site hazırlayınca ya da kendi tarayıcısında gezinince sayfa sohbetin yanında kendiliğinden açılır.",
  },
};

export type TarayiciMetinleri = typeof tr;

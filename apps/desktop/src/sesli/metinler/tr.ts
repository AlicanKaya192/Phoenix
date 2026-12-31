/** Speaking with Phoenix: the island, the answer's window and the settings. */
export const tr = {
  dinliyor: "Dinliyorum",
  duydu: "Duydum",
  gitmedi: "Soramadım",
  konusuyor: "Cevabı söylüyorum",
  sustur: "Sustur",
  kapat: "Kapat",
  tasi: "Taşımak için sürükle",
  yaziyor: "Yazıyor",
  secenekler: "Seçenekler:",
  /** Above the composer, once the user allowed all of it aloud. */
  sormaz: {
    baslik: "Bu sohbette sormadan yapıyor",
    alt: "Sesle “hepsini kabul et” dedin. Geri alınamayan işler yine sorulur.",
    geri: "Yine sor",
  },
  mikrofon: {
    kapat: "Mikrofonu kapat",
    ac: "Mikrofonu aç",
    kapandi: "Mikrofon kapalı",
    acildi: "Mikrofon açık",
  },
  anlik: {
    ses: (yuzde: number) => `Ses %${yuzde}`,
    sessiz: "Ses kapalı",
    play: "Müzik çalıyor",
    pause: "Müzik durdu",
    next: "Sonraki parça",
    previous: "Önceki parça",
    calanYok: "Çalan bir şey yok",
    parlaklik: (yuzde: number) => `Parlaklık %${yuzde}`,
    pil: (yuzde: number, sarjda: boolean) => `Pil %${yuzde}${sarjda ? ", fişe takılı" : ""}`,
    goruntu: "Ekran görüntüsü Resimler klasöründe",
    tamam: "Tamam",
    aciliyor: (ad: string) => `${ad} açılıyor`,
  },
  ayar: {
    grup: "Sesle konuşma",
    dinle: "“Phoenix” deyince dinle",
    dinleAciklama:
      "Mikrofon hep açık kalır ve yalnızca “Phoenix” sözünü bekler. Sesin bu bilgisayarda yazıya çevrilir, kaydedilmez. Sorulan izni sesle de verebilirsin; veri silen işleri yalnızca elinle onaylarsın. Hava durumunu sorduğunda yalnızca şehrin adı ve gün open-meteo.com'a gider.",
    adaKapali: "Ada penceresi kapalıyken çalışmaz.",
    dinliyor: "Dinliyor. “Phoenix, saat kaç?” gibi söyle.",
    hazirlaniyor: "Hazırlanıyor…",
    dinlemeDosyasi: (boyut: string) =>
      `Önce dinleme modeli inmeli: ${boyut}, bir kez, huggingface.co adresinden.`,
    kart: "Ekran kartıyla dinle",
    kartDosyasi: (boyut: string) =>
      `Ekran kartın seni daha hızlı ve daha az hatayla duyabilir. Modeli ${boyut}, bir kez, huggingface.co adresinden iner.`,
    sesDosyasi: (boyut: string) =>
      `Önce ses modeli inmeli: ${boyut}, bir kez, huggingface.co adresinden. İnene kadar cevaplar ekranda yazar.`,
    indir: "İndir",
    durdur: "Durdur",
    iniyor: (yuzde: number) => `İniyor: %${yuzde}`,
    indirilemedi: {
      unreachable: "İndirilemedi. İnternet bağlantına bak; kaldığı yerden devam eder.",
      wrong: "İnen dosya beklenen dosya değildi, silindi. Yeniden dene.",
      not_kept: "Dosya kaydedilemedi. Diskte yer kaldığına bak.",
    },
    sagir: {
      no_microphone: "Mikrofon bulunamadı. Takınca kendiliğinden dinlemeye başlar.",
      not_allowed:
        "Windows mikrofona izin vermiyor: Ayarlar, Gizlilik ve güvenlik, Mikrofon bölümünden aç.",
      no_model: "Dinleme modeli okunamadı.",
      unsupported: "Bu bilgisayarda henüz çalışmıyor.",
      gone: "Dinleme durdu. Kapatıp yeniden aç.",
    },
    dil: "Konuştuğun dil",
    dilAciklama:
      "Dil dosyaları ortaktır, yenisini indirmen gerekmez. Türkçe ve İngilizce dışında hatırlatıcı ve hava durumu gibi işleri Phoenix değil ajan yapar; biraz daha uzun sürer.",
    cinceSes: "Çince sesi",
    cinceDosyasi: (boyut: string) =>
      `Çince cevapları duymak için ayrı bir ses dosyası inmeli: ${boyut}, bir kez, huggingface.co adresinden. İnene kadar cevaplar ekranda yazar. Bu dilde yalnızca kadın sesi var.`,
    cevap: "Cevaplar",
    cevapAciklama:
      "Sesli söylersen cevap böyle gelir. Böyle başlayan sohbet sorulmadan vault'a kaydedilir; “Hiç kaydetme” seçiliyse kaydedilmez.",
    sormadan: "Sesle istediğini sormadan yap",
    sormadanAciklama:
      "Program açma, çizme, dosya yazma, internette arama gibi işler izin beklemez. Silme, gönderme, internetten indirme ve kurma yine sorulur.",
    mikrofon: "Mikrofon",
    mikrofonAciklama:
      "Kapalıyken Phoenix seni hiç duymaz; geri kalanı çalışmaya devam eder. Ada'daki mikrofon düğmesi de aynısını yapar.",
    mikrofonSimdiKapali: "Mikrofon kapalı. Phoenix seni duymuyor.",
    mikrofonTusu: "Mikrofon kısayolu",
    mikrofonTusuAciklama: "Hangi programda olursan ol mikrofonu kapatıp açar.",
    mikrofonTuslari: {
      ctrl_shift: "Ctrl + Shift + F9",
      alt: "Alt + F9",
      ctrl_alt: "Ctrl + Alt + F9",
    },
    yollar: { sesli: "Sesli", yazi: "Ekranda yazı" },
    ses: "Phoenix'in sesi",
    sesAciklama: "Ses bu bilgisayarda yapay zekâyla üretilir.",
    sesler: { F1: "Kadın", M4: "Erkek" },
    dene: "Dinle",
    ornek: "Merhaba, ben Phoenix. Bana adımla seslenebilirsin.",
    yer: "Yazının yeri",
    yerAciklama: "Ekranın ortasında başlar. Fareyle sürükleyip istediğin yere koy, orada kalır.",
    ortala: "Ortaya al",
  },
};
export type SesliMetinleri = typeof tr;

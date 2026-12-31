/** The introduction: what Phoenix can do and how each of it is used. */
export const tr = {
  baslik: "Phoenix'i tanı",
  bolumler: "Bölümler",
  kapat: "Tanıtımı kapat",
  geri: "Geri",
  ileri: "İleri",
  basla: "Başla",
  kacinci: (sira: number, toplam: number) => `${sira} / ${toplam}`,

  ajanlar: {
    ad: "Ajanların",
    baslik: "Kendi hesabınla çalışır",
    metin:
      "Phoenix, bilgisayarındaki Claude, Codex ve Gemini'yi tek pencerede toplar. Kendi aboneliğinle giriş yaparsın; Phoenix şifreni görmez. Başlamak için birini bağlaman yeter. Claude Code, Codex, Antigravity ve ChatGPT'deki eski sohbetlerini menüden aktarıp burada sürdürebilirsin.",
    dugme: "Hesaplarını aç",
  },
  taraflar: {
    ad: (sohbet: string, kod: string) => `${sohbet} ve ${kod}`,
    baslik: (sohbet: string, kod: string) => `Soru için ${sohbet}, proje için ${kod}`,
    metin: (sohbet: string, kod: string) =>
      `Sol üstteki iki simge taraf değiştirir. ${sohbet} tarafında soru sorar, yazı ve dosya hazırlatırsın. ${kod} tarafında bir klasör seçersin; ajan o klasördeki dosyalarla çalışır. Bilgisayarında Blender, Unity ya da Unreal Engine varsa ajan o programda da çalışabilir.`,
    sohbetOrnekleri: ["Bu metni sadeleştir", "Aylık bütçe tablosu hazırla"],
    kodOrnekleri: ["Testler neden kalıyor, bul ve düzelt", "Giriş sayfasını yeniden düzenle"],
  },
  izin: {
    ad: "İzinler",
    baslik: "Önemli bir işten önce sana sorar",
    metin:
      "Ajan komut çalıştırmak istediğinde böyle bir kart çıkar. Yalnızca bir kez izin verebilir, aynı iş için bir daha sormamasını söyleyebilir ya da hayır diyebilirsin. Veri silen komutlar her seferinde sorulur.",
    dugme: "Neyin sorulacağını seç",
  },
  ada: {
    ad: "Ada",
    baslik: "Phoenix arkadayken de ne yaptığını gör",
    metin:
      "Ada, ekranın üst kenarındaki küçük penceredir. Ajan çalışırken hangi adımda olduğunu yazar. Fareyi üstüne getirince adımlar açılır; izin isterse oradan cevap verirsin.",
    dugme: "Adayı ayarla",
    is: "Ödevi hazırla",
    adimlar: ["Ödevi oku", "Kaynakları topla", "Cevapları yaz", "Dosyayı kaydet"],
  },
  sesli: {
    ad: "Sesle konuşma",
    baslik: "Önce “Phoenix” de, sonra isteğini söyle",
    metin:
      "Mikrofon yalnızca adını bekler; bu yüzden her isteğe “Phoenix” diye başla. Ada açılınca seni duymuş demektir. Altında hangi modelle konuştuğun yazar. O çalışırken de aynı şekilde araya girebilirsin. Ses dosyaları ayarlardan bir kez iner. Türkçe ve İngilizce hazır gelir, öteki sekiz dili ayarlardan seçersin; Çincenin sesi ayrıca iner. Sesin bu bilgisayarda yazıya çevrilir ve saklanmaz.",
    tusAciklama: "Mikrofonu her programda açıp kapatır. Şimdi seç ya da sonra ayarlardan.",
    dugme: "Sesle konuşmayı aç",
    ornekler: [
      { soz: "Phoenix, hesap makinesini aç", ne: "Programları açar ve kullanır" },
      { soz: "Phoenix, yarın yağmur yağacak mı?", ne: "Kısaca söyler" },
      { soz: "Phoenix, Opus'a geç", ne: "Modeli değiştirir" },
      { soz: "Phoenix, Claude ile bir oyun yaz", ne: "İşi başka bir ajana verir" },
      { soz: "Phoenix, geri çekil", ne: "Ekrandan çekilir" },
    ],
  },
  vault: {
    ad: "Vault",
    baslik: "Notların ve sohbetlerin kendi klasöründe",
    metin:
      "Vault, bilgisayarındaki sıradan bir klasördür ve ayarlardan açılır. Obsidian kullanıyorsan kendi vault'unu bağlayabilir ya da notlarını kopyalayabilirsin. Yeni bir sohbet başlarken oraya kaydedilsin mi diye sorulur. Ajanlar notlarını yalnızca sen izin verirsen okur.",
    dugme: "Vault'u ayarla",
    klasorler: ["Sohbetler", "Kararlar", "Fikirler", "Projeler"],
    not: "Hafta sonu planı",
    satirlar: ["Cumartesi sabah yola çık.", "Otel için iki seçenek var:"],
    bag: "Otel karşılaştırması",
  },
  harita: {
    ad: "Vault haritası",
    baslik: "Bütün notların beynin çevresinde",
    metin:
      "Vault'u açınca karşına bu harita gelir. Yeni değişen notlar beyne yakın, eskiler dışta durur; her dilim bir klasördür. Bir ada tıklayınca o not açılır. İstersen küme ve düzlem görünümlerine geçersin.",
  },
  telefon: {
    ad: "Telefon",
    baslik: "Masadan kalkınca telefondan sürdür",
    metin:
      "Android telefonuna Phoenix uygulamasını kurup bu bilgisayarla eşleştir. Sohbetlerini okur, ajana yazar, izin isteklerini cevaplarsın. Bunun için bilgisayar açık ve telefonla aynı ağda olmalı.",
    dugme: "Telefon ekle",
    sohbetler: ["Aylık bütçe tablosu", "Giriş sayfası", "Hafta sonu planı"],
  },
  kisayollar: {
    ad: "Kısayollar",
    baslik: "En çok işine yarayacak tuşlar",
    metin:
      "Hepsini ayarlardan değiştirebilirsin. Bu tanıtım sol üstteki menüde durur; istediğin zaman yeniden açabilirsin.",
    dugme: "Bütün kısayollar",
    yeni: "Yeni sohbet",
    ara: "Sohbetlerde ara",
    palet: "Her komutu adıyla bul",
    ayarlar: "Ayarlar",
  },
};

export type RehberMetinleri = typeof tr;

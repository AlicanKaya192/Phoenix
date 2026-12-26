/** The texts for the logins agents may fill in; Turkish is the source language. */
export const tr = {
  baslik: "Otomatik doldurma kasası",
  aciklama:
    "Ajan, kendi tarayıcısında giriş formlarını senin onayınla doldurur. Kullanıcı adını ve parolanı görmez.",
  tarayiciKapali: "Ajan tarayıcısı kapalı. Kasa yalnızca o açıkken çalışır.",
  kayitlar: "Kayıtlar",
  kayitYok: "Henüz kayıt yok.",
  kapaliyken: "Kasa kapalıyken kayıt eklenemez.",
  kayitEkle: "Kayıt ekle",
  ad: "Kaydın adı",
  adNotu: "Ajan bu adı görür.",
  site: "Site",
  kullanici: "Kullanıcı adı",
  parola: "Parola",
  kullaniciAdi: "kullanıcı adı",
  parolasi: "parola",
  kaydet: "Kaydet",
  vazgec: "Vazgeç",
  kaldir: "Kaldır",
  yerelNot:
    "Bu bilgisayardaki bir siteyi ajanın kendisi de yazmış olabilir. Orada başka yerde kullandığın bir parolayı kullanma.",
  sonDoldurmalar: "Son doldurmalar",
  yersiz: "tanınmayan adres",
  korumalar: "Korumalar",
  okunamadi: "Doldurma kasası okunamadı",
  degismedi: "Doldurma kasası değişmedi",
  kaydiKaldir: (ad: string) => `${ad}: kaldır`,
  silme: {
    baslik: "Kaydı kaldır",
    metin: (ad: string) =>
      `${ad} kaydının kullanıcı adı ve parolası bu bilgisayardan silinir. Geri getirilemez.`,
  },
  sonuclar: {
    filled: "dolduruldu, sen onayladın",
    no_login: "doldurulmadı: bu site için kayıt yok",
    sent_elsewhere: "doldurulmadı: form başka bir siteye gönderiliyor",
  },
  koruma: [
    {
      ad: "Değerler bu bilgisayarın parola kasasında durur",
      aciklama: "Phoenix'in kendi dosyalarına ve yedeklerine yazılmaz.",
    },
    {
      ad: "Ajan değerleri görmez",
      aciklama: "Sayfa metninde, sohbet kaydında ve ekran görüntüsünde gizlenir.",
    },
    { ad: "Her doldurmada sorulur", aciklama: "Verdiğin izin yalnızca o sefer için geçerlidir." },
    {
      ad: "Başka sitede doldurulmaz",
      aciklama: "Sayfanın ya da formun gönderildiği adres kaydettiğin site değilse doldurulmaz.",
    },
  ],
  uyari: {
    baslik: "Otomatik doldurma kasasını aç",
    risk: "Ajan değerleri görmez, ama doldurduğun site onları alır. Yanlış yazılan bir site adı parolanı o siteye verir.",
    ac: "Aç",
  },
  redler: {
    off: "Önce kasayı aç.",
    bad_name: "Kayda en çok 60 harflik bir ad ver.",
    same_name: "Bu site için aynı adda bir kayıt var.",
    bad_place: "Bir site adı yaz, örneğin ornek.com ya da localhost:5173.",
    no_value: "Kullanıcı adı ya da parola yaz.",
    bad_value: "Bu değer çok uzun ya da forma yazılamayan bir karakter içeriyor.",
    too_many: "Kasa dolu. Önce bir kaydı kaldır.",
    vault_failed: "Bu bilgisayarın parola kasası yanıt vermedi. Yeniden dene.",
  },
  kart: {
    kayit: "Kayıt",
    sayfa: "Sayfa",
    gonderim: "Gönderildiği yer",
    alanlar: "Alanlar",
    eslesiyor: "eşleşiyor",
    sayfaninKendisi: "sayfanın kendisi gönderir",
    not: "Ajan değerleri görmez. Form yalnızca doldurulur, gönderilmez.",
  },
};

export type KasaMetinleri = typeof tr;

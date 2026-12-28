/** The texts of the kept permissions, the security audit and the diagnostic package. */
export const tr = {
  kapalilar: {
    baslik: "Ajanlara kapalı olanlar",
    aciklama: "Bunlar hazır hâlde kapalıdır. Açtığında ajan yine her seferinde sana sorar.",
    soru: "Ajanlara açılsın mı?",
    ac: "Aç",
    acikDurumu: "ajanlara açık",
    turler: {
      terminals: {
        ad: "Terminaller",
        acarsa: "Ajan orada senin komut kurallarına takılmadan komut çalıştırabilir.",
      },
      file_explorer: {
        ad: "Dosya Gezgini",
        acarsa: "Ajan bilgisayarındaki her dosyayı oradan açabilir, taşıyabilir ve silebilir.",
      },
      system_settings: {
        ad: "Sistem ayarları",
        acarsa:
          "Ajan Windows ayarlarını, kayıt defterini ve Görev Yöneticisi'ni değiştirebilir, Windows'un sana sorduğu soruları görebilir.",
      },
      password_managers: {
        ad: "Parola yöneticileri",
        acarsa: "Ajan ekranda görünen parolaları okuyabilir.",
      },
      other_agents: {
        ad: "Öteki yapay zekâ uygulamaları",
        acarsa: "Ajan oradaki bir ajana senin yerine izin verebilir.",
      },
      phoenix: {
        ad: "Phoenix'in kendisi",
        acarsa:
          "Ajan kendi izin kartlarını onaylayabilir, Phoenix'in ayarlarını ve sohbet kayıtlarını bozabilir.",
      },
      sign_in_files: {
        ad: "Ajanların giriş dosyaları",
        acarsa: "Ajan Claude, Codex ve Gemini hesaplarının giriş bilgisini okuyabilir.",
      },
      password_fields: {
        ad: "Parola kutuları",
        acarsa:
          "Ajan öteki programlardaki parola kutularına yazabilir. Yazdığı, sohbet kaydında görünür.",
      },
      system_keys: {
        ad: "Sistem kısayolları",
        acarsa: "Ajan Alt+Tab ya da Ctrl+Shift+Esc ile izin vermediğin bir programa geçebilir.",
      },
    },
  },
  yineDeSor: "Yine de sorulsun",
  sirDosyasi: "Anahtar ve parola dosyaları okunmadan önce",
  sirDosyasiAciklama:
    ".env, .npmrc, *.pem gibi dosyalar. Kapatırsan ajan bunları sormadan okur ve içindekiler modele gider.",
  sesleZarar: "Sesle istenen silme, ödeme ve gönderme",
  sesleZararAciklama:
    "Kapatırsan bilgisayarda sesle istediğin geri alınamayan işler de sormadan yapılır.",
  sesleArama: "Sesli sohbette web araması",
  sesleAramaAciklama:
    "Phoenix aramayı kendisi sormaz. Ajan programına eklediğin bir kanca (hook) soruyorsa kapatınca o da sormadan geçer.",
  kayitliIzinler: "Kayıtlı izinler",
  kapaliGelir: "Kayıtlı izinler · kapalı gelir",
  kaydetmeyeIzinVer: "İzin kartından kural kaydetmeye izin ver",
  kaydetmeyeIzinVerAciklama: "Kayıtlı kurallar eşleşen komutları sormadan çalıştırır.",
  kayitliIzin: (sayi: number) => `Kayıtlı ${sayi} izin`,
  ornekNotu: "örnek: anahtar açıkken",
  uygulanmiyor: "anahtar kapalı: şu an uygulanmıyor",
  kalip: "Kalıp",
  arac: "Araç",
  proje: "Proje",
  sure: "Süre",
  kabuk: "Kabuk",
  saatKaldi: (saat: number) => `${saat} saat kaldı`,
  dakikaKaldi: (dakika: number) => `${dakika} dk kaldı`,
  kaldir: "Kaldır",
  izniKaldir: (kalip: string) => `Kaldır: ${kalip}`,
  kayitNotu:
    "Kayıt proje, araç ve girdi kalıbıyla sınırlıdır ve süreyle biter. Yıkıcı komutlar ve yasak kuralları kayıtla aşılamaz.",
  kayitlarOkunamadi: "Kayıtlı izinler okunamadı",
  izinKaldirilamadi: "İzin kaldırılamadı",

  guvenlikDenetimi: "Güvenlik denetimi",
  henuzDenetlenmedi: "Henüz denetlenmedi",
  sonDenetim: (zaman: string) => `Son denetim: ${zaman}`,
  simdiDenetle: "Şimdi denetle",
  denetlenemedi: "Denetlenemedi",
  madde: (sayi: number) => `${sayi} madde`,
  uyari: (sayi: number) => `${sayi} uyarı`,
  ayarGevsetildi: (sayi: number) => `${sayi} ayar gevşetildi`,
  yalnizBuBilgisayar: "Çekirdek yalnızca 127.0.0.1'i dinliyor",
  baskalariErisebilir: "Çekirdek başka bilgisayarların ulaşabileceği bir adresi dinliyor",
  kayitSifreli: "Kayıt şifreli",
  kayitSifresiz: "Kayıt şifreli değil",
  kayitBakilamadi: "Kaydın şifreli olup olmadığına bakılamadı",
  klasorKapali: "Kural ve kayıt klasörü ajanlara kapalı",
  klasorKapaliAyrinti: "klasörün adı geçen çağrılar reddedilir",
  klasorAcik: "Kural ve kayıt klasörü ajanlara açık",
  acik: "açık",
  kapali: "kapalı",
  yeniKurulumdaki: "yeni kurulumdaki ayar",
  dahaSiki: "yeni kurulumdakinden sıkı",
  gevsetildi: "gevşetildi",
  baziIslemlerSorulmaz: "bazı işlemler sorulmadan çalışır",
  hicbirIslemSorulmaz: "hiçbir işlem sorulmaz",
  gecerliIzin: (sayi: number) => `${sayi} geçerli izin`,
  uygulanmayanIzin: (sayi: number) => `${sayi} kayıt uygulanmıyor`,
  yedekAnahtari: "Yedeklerin anahtarı",
  anahtarAktarilmadi: "dışa aktarılmadı",
  anahtarAktarildi: (zaman: string) => `dışa aktarıldı: ${zaman}`,
  ayaraGit: "Ayara git",
  denetimNotu:
    "Denetim yalnızca okur; sonuç bu ekranda kalır. Bir ayar, yeni kurulumdaki hâlinden daha az soruyorsa gevşetilmiş sayılır.",

  tanilamaPaketi: "Tanılama paketi",
  tanilamaAciklama:
    "Hata bildirmek için bir dosya oluşturur. Hiçbir yere yüklenmez; paylaşmadan önce gözden geçir.",
  paketiOlustur: "Paketi oluştur",
  sonBirSaat: "Son 1 saatin olay kaydı · yalnızca tür, saat, araç adı, karar ve hata bilgisi",
  surumVeAyarlar: "Sürüm ve ayar özeti",
  paketteYok: "Mesajların, komutlar, dosya yolları ve dosya içerikleri: pakette yok",
  paketKaydedildi: "Paket kaydedildi.",
  paketKaydedilemedi: "Paket kaydedilemedi",
};

export type GuvenlikMetinleri = typeof tr;

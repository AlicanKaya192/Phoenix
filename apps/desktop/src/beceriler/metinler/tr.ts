const s = (sayi: number) => sayi.toLocaleString("tr");
const komut = (sayi: number) => `${s(sayi)} komut`;
const beceri = (sayi: number) => `${s(sayi)} beceri`;

export const tr = {
  kutuphane: "Kütüphane",
  komutlar: "Komutlar",
  beceriler: "Beceriler",
  gosterilen: "Gösterilen tür",
  komut: "Komut",
  beceri: "Beceri",
  kaynak: "Kaynak",
  kapsam: "Kapsam",
  kullanici: "Kullanıcı",
  komutSayisi: komut,
  beceriSayisi: beceri,
  ikiSayi: (komutlar: number, beceriler: number) => `${komut(komutlar)} · ${beceri(beceriler)}`,
  ara: "Komut ve becerilerde ara",
  araIpucu: "Ad, açıklama ya da yol",

  tarama: "Kütüphane taraması",
  saltOkur: "Tarama salt okurdur, hiçbir dosyayı değiştirmez.",
  sonTarama: (zaman: string) => `Son tarama: ${zaman}`,
  yenidenTara: "Yeniden tara",
  bakiliyor: "Klasörlere bakılıyor…",
  projeler: "Proje klasörleri, Phoenix'te sohbeti olan projelerdir.",
  yalnizcaYerel:
    "Komut ve beceriler yalnızca bu bilgisayardaki dosyalardan gelir. Dışarıdan indirme ve pazar yeri yok.",
  kisaltildi: "Liste kısaltıldı: klasörlerde Phoenix'in baktığından çok dosya var.",
  bos: "Komut ya da beceri bulunamadı",
  bosAciklama:
    "Claude Code, Codex ve Gemini bunları kendi klasörlerinden okur: .claude/commands, .claude/skills, .codex/skills, .gemini/config/skills ve projede .agents/skills. Oraya bir dosya koyunca burada görünür.",
  komutYok: "Hiç komut yok.",
  beceriYok: "Hiç beceri yok.",
  sonucYok: (aranan: string) => `“${aranan}” ile eşleşen yok.`,

  sorun: {
    link: "Başka bir yere giden bir bağlantı; Phoenix bağlantıları izlemez.",
    too_large: "Burada açmak için çok büyük.",
    not_text: "Metin olarak okunamıyor.",
    unreadable: "Okunamıyor. Bu dosyaya iznin olmayabilir.",
    gone: "Artık yerinde değil. Yeniden tara.",
    read_only: "Salt okunur olarak işaretli; değiştirilemez.",
    unwritable: "Yazılamadı ya da eski hâli saklanamadı; dosya değişmedi.",
  },
  taranamadi: "Klasörlere bakılamadı",
  acilamadi: "Dosya açılamadı",
  farkAlinamadi: "Fark gösterilemedi",
  kaydedilemedi: "Kaydedilemedi",

  yerelDosya: "yalnızca yerel dosya",
  metni: (ad: string) => `${ad} dosyasının metni`,
  farkiGor: "Farkı gör",
  fark: "Kaydetmeden önce fark",
  farkEksik: (sayi: number) => `Farkın ${s(sayi)} satırı gösterilmiyor.`,
  sirVar: (satir: number) =>
    `${s(satir)}. satırda anahtar ya da şifreye benzeyen bir metin var. Ajanlar bu dosyayı okur; orada durması gerekmiyorsa kaydetmeden önce çıkar.`,
  kaydet: "Kaydet",
  iptal: "İptal",
  kaydedilmedi: "Kaydedilmemiş değişiklik var.",
  birak: "Değişiklikleri bırak",
  duzenlemeyeDon: "Düzenlemeye dön",
  kaydedildi: "Kaydedildi. Eski hâli burada duruyor:",
  degisti: "Dosya bu arada diskte değişti",
  degistiNeden: "Hiçbir şey kaydedilmedi; yazdığın metin burada duruyor.",
  yeniHaliyleKarsilastir: "Yeni hâliyle karşılaştır",
};

export type BeceriMetinleri = typeof tr;

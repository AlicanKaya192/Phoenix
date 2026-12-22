/** The texts of the Codex permission settings; Turkish is the source language. */
export const tr = {
  grupNotu: "Codex'in sormadığı işlemi Phoenix denetleyemiyor",
  neZamanSorsun: "Codex ne zaman sorsun",
  nereyeYazabilsin: "Codex nereye yazabilsin",
  onay: {
    every_action: {
      ad: "Her işlemde sor",
      aciklama: "Komut çalıştırmadan ve dosya değiştirmeden önce sana sorar.",
    },
    when_needed: {
      ad: "Gerek görürse sor",
      aciklama: "Ne zaman soracağına Codex karar verir; bazı işlemler sorulmaz.",
    },
    never: { ad: "Hiç sorma", aciklama: "Hiçbir işlem sana sorulmaz; Phoenix de denetleyemez." },
  },
  yazma: {
    read_only: { ad: "Yalnızca okusun", aciklama: "Dosyaları okur, hiçbirini değiştiremez." },
    project_folder: {
      ad: "Proje klasörüne yazsın",
      aciklama: "Yalnızca seçili projenin klasöründe değişiklik yapar.",
    },
    everywhere: {
      ad: "Her yere yazsın",
      aciklama: "Bilgisayarda eriştiğin her klasörde değişiklik yapabilir.",
    },
  },
  varsayilan: "varsayılan",
  varsayilanaDon: "Varsayılana dön",
  kabukNotu: (secenek: string) => `Codex bunun dışında: aşağıda "${secenek}" seçili.`,
  uyariSatiri: "Gevşetme uyarısı",
  uyariSatiriAciklama: (secenek: string) =>
    `"${secenek}" için kapalı. Açarsan bu seçeneğe geçerken yeniden gösterilir.`,
  uyariyiAc: "Uyarıyı yeniden aç",
  gevsetme: {
    when_needed: {
      baslik: "Codex daha az sorsun mu?",
      ne: "Bu ayarda hangi işlemi sana soracağına Codex kendi karar verir.",
      risk: "Phoenix'in denemelerinde bu ayarda bazı komutlar ve dosya değişiklikleri onay kartına hiç gelmeden çalıştı. Sorulmayan işlemi Phoenix denetleyemiyor: yasak kuralların ve yıkıcı komut uyarısı da devreye girmez.",
    },
    never: {
      baslik: "Codex hiç sormasın mı?",
      ne: "Codex komutları ve dosya değişikliklerini sana sormadan yapar.",
      risk: "Hiçbir işlem onay kartına gelmez ve Phoenix hiçbirini denetleyemez: yasak kuralların ve yıkıcı komut uyarısı da devreye girmez. Yanlış bir komutu ancak çalıştıktan sonra görürsün.",
    },
    everywhere: {
      baslik: "Codex her yere yazabilsin mi?",
      ne: "Codex proje klasörünün dışındaki dosyaları da değiştirebilir.",
      risk: "Belgelerin, ayar dosyaların ve başka projelerin de buna girer. Proje dışındaki bir değişikliği projenin Git geçmişinden geri alamazsın.",
    },
  },
  degismeyenler: "Değişmeyenler",
  sorulanOnaydanGecer: "Codex'in sorduğu her işlem yine senin onayından geçer",
  yazmaYeriDegismez: "Codex'in yazabildiği yer değişmez",
  komutlarGorunur: "Çalışan komutlar yine sohbette görünür",
  sormaZamaniDegismez: "Codex'in ne zaman soracağı değişmez",
  // Both defaults, "Her işlemde sor" and "Proje klasörüne yazsın", take the same ending.
  geriDonebilirsin: (secenek: string) => `İstediğin an "${secenek}"a dönebilirsin`,
  birDahaGosterme: "Bu uyarıyı bir daha gösterme",
  birDahaGostermeAciklama: "Yalnızca bu seçenek için. Güvenlik sayfasından yeniden açabilirsin.",
  iptal: "İptal",
  yineDeDegistir: "Yine de değiştir",
  kapat: "Kapat",
};

export type CodexIzinMetinleri = typeof tr;

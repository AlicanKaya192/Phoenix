/** The help balloons' texts; Turkish is the source language. */
export const tr = {
  buNe: (ad: string) => `${ad}: bu ne demek`,
  neyiDegistirir: "Neyi değiştirir",
  kabukKomutlari: {
    ne: "Ajanın terminalde çalıştırdığı komutlar: test, kurulum, git gibi.",
    degisen:
      '"Her seferinde sor" her komutu sana getirir. "Güvenli komutlara sorma" yalnızca okuyan komutları sormadan geçirir. "Sorma" yıkıcı görünenler dışında hiçbirini sormaz; yasak kuralların yine geçerlidir. Codex\'in sormadığı komutlar bunun dışındadır. Kurallar komutun yazısına bakar; bir dosyaya adını yazmadan ulaşan komutu göremez.',
  },
  dosyaYazma: {
    ne: "Ajanın bir dosyayı oluşturması ya da değiştirmesi.",
    degisen:
      '"Her seferinde sor" her değişikliği sana getirir. "Proje içinde serbest" projedeki sıradan dosyaları sormadan geçirir; proje dışı ile ayar ve betik dosyaları yine sorulur.',
  },
  codexOnayi: {
    ne: "Codex'in bir işlemi yapmadan önce sana ne zaman danışacağı.",
    degisen:
      "Sormadığı işlem Phoenix'e hiç uğramaz; izin kuralların orada uygulanmaz. Daha gevşek seçim sıradaki mesajında geçerli olur, daha sıkısı çalışan işi hemen durdurur.",
  },
  codexYazma: {
    ne: "Codex'in dosya değiştirebileceği alan.",
    degisen:
      '"Yalnızca okusun" seçiliyken dosya değişikliği reddedilir. "Her yere yazsın" projenin dışını da açar.',
  },
  sikiModAdi: "Sıkı mod",
  sikiMod: {
    ne: "Telefondan başlayan işlerde yalnızca Phoenix'te kayıtlı izin kuralların uygulanır.",
    degisen: "Ajanın kendi izin listesi bu işlerde sayılmaz. Kapatılamaz.",
  },
};

export type YardimMetinleri = typeof tr;

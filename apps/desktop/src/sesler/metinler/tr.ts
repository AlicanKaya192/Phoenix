/** The notification sounds in the island's settings (v5c.py `sesler`). */
export const tr = {
  grup: "Bildirim sesleri",
  durum: { acik: "açık", kapali: "kapalı" },
  aciklama: "Ses kapalıyken hiçbir olay ses çıkarmaz.",
  secenekler: "Ses seçenekleri",
  olaylar: { onay: "Onay bekliyor", bitti: "Bitti", hata: "Hata", mesaj: "Ajan mesajı" },
  sesler: {
    "kisa-can": "Kısa çan",
    yumusak: "Yumuşak",
    "iki-vurus": "İki vuruş",
    yok: "Yok",
  },
  dinle: (olay: string) => `Dinle: ${olay}`,
  ozelZil: "Özel zil",
  ozelZilAciklama:
    "Yalnızca bu bilgisayardan seçtiğin ses dosyası. Adres ve indirme kabul edilmez.",
  dosyaSec: "Dosya seç",
  duzey: "Ses düzeyi",
  sorunlar: {
    missing: "Seçtiğin dosya yerinde yok.",
    unreadable: "Dosya bozuk ya da okunamıyor.",
    too_large: "Dosya çok büyük; en çok 2 MB olabilir.",
    unsupported: "Yalnızca WAV ve MP3 dosyaları çalınır.",
    failed: "Phoenix dosyaya ulaşamadı.",
  },
  hazirDonuldu: "Yerine hazır ses çalınıyor.",
};

export type SesMetinleri = typeof tr;

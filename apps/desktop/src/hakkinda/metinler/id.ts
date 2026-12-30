import type { HakkindaMetinleri } from "./tr";

export const id: HakkindaMetinleri = {
  ne: "Menjalankan Claude, Codex, dan Gemini dalam satu jendela dengan akun Anda sendiri.",
  kopyala: "Salin info versi",
  kopyalandi: "Tersalin",
  kopyalanamadi: "Tidak dapat disalin",
  giden: "Apa yang keluar ke internet",
  gidenler: {
    phoenix: {
      ad: "Phoenix sendiri",
      aciklama:
        "Tidak mengirim data penggunaan maupun laporan kerusakan. Tidak ada server Phoenix yang mengumpulkan data Anda.",
    },
    surum: {
      ad: "Pemeriksaan pembaruan",
      aciklama:
        "Menanyakan ke github.com apakah ada versi baru dan tidak mengirim apa pun tentang Anda. Bisa dimatikan di halaman ini.",
    },
    ajan: {
      ad: "Yang Anda tulis kepada agen",
      aciklama:
        "Pesan Anda, berkas yang dilampirkan, dan yang dibaca agen dikirim ke layanan agen yang dipilih: Anthropic untuk Claude, OpenAI untuk Codex, Google untuk Gemini. Dengan model di komputer ini, semua itu tidak keluar.",
    },
    ses: {
      ad: "Suara Anda",
      aciklama:
        "Diubah menjadi teks di komputer ini; rekamannya tidak disimpan. Teksnya dikirim seperti pesan yang Anda ketik kepada agen.",
    },
    hava: {
      ad: "Cuaca",
      aciklama:
        "Saat Anda bertanya lewat suara, nama dan letak kota serta harinya dikirim ke open-meteo.com.",
    },
    model: {
      ad: "Model suara",
      aciklama:
        "Diambil dari huggingface.co saat Anda mengunduhnya. Setelah itu berjalan tanpa internet.",
    },
    beceri: {
      ad: "Pencarian skill",
      aciklama: "Jika Anda mencari skill di GitHub, kata yang diketik dikirim ke github.com.",
    },
    telegram: {
      ad: "Telegram",
      aciklama: "Jika dihubungkan, percakapan dengan bot Anda melewati Telegram. Awalnya nonaktif.",
    },
    discord: {
      ad: "Discord",
      aciklama:
        "Jika diaktifkan, profil Anda menunjukkan bahwa Anda memakai Phoenix dan berapa agen yang bekerja. Nama proyek dan pesan tidak dikirim.",
    },
    telefon: {
      ad: "Ponsel Anda",
      aciklama: "Terhubung langsung ke komputer ini di jaringan yang sama, tanpa server perantara.",
    },
  },
  parcalar: "Suara dan cuaca",
  parcalarNot:
    "Model suara disertakan dalam berkas instalasi yang besar; pada yang kecil, model diunduh saat kamu memintanya.",
  whisper: "Mengubah ucapan Anda menjadi teks.",
  supertonic:
    "Suara Phoenix. Dihasilkan AI dan tidak boleh disajikan sebagai suara orang sungguhan.",
  ema: "Suara perempuan berbahasa Turki. Dirancang AI dan bukan milik orang sungguhan.",
  hava_verisi: "Data cuaca.",
  sayfasi: (ad) => `Buka halaman ${ad}`,
  lisanslar: "Lisensi",
  kaynakAciklama: "Membuka halaman Phoenix di GitHub.",
  paketAciklama: (sayi) => `${sayi} paket di dalamnya dan kode dari proyek lain.`,
  paketler: (sayi) => `Paket (${sayi})`,
  alinan: "Kode dari proyek lain",
  ara: "Cari paket atau lisensi",
  paketYok: "Tidak ada paket dengan nama ini.",
  kapat: "Tutup",
};

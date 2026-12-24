import type { GozlemciMetinleri } from "./tr";

export const id: GozlemciMetinleri = {
  baslik: "Agen pengamat",
  ayar: "Biarkan model kedua mengamati pemanggilan alat",
  aciklama: "Ia menulis peringatan di obrolan bila ada yang mencurigakan.",
  modelYok: "Pilih model dahulu.",
  model: "Model",
  modelAciklama:
    "Dengan model lokal, tidak ada yang keluar dari komputer ini. Codex dan Gemini tidak dapat dipilih karena tidak bisa ditanya tanpa alat.",
  yerelYok: "Model lokal yang Anda aktifkan di pengaturan juga muncul di sini.",
  claude: "Claude Haiku",
  not: "Ia hanya memperingatkan: tidak memberi izin dan tidak menghentikan perintah. Model menerima pesan terakhir dan pemanggilan alat; rahasia disembunyikan dan keluaran alat tidak dikirim.",
  sinir: "Claude ditanya paling banyak 200 kali sehari.",
  politika: "Kebijakan mematikan pengamat.",
  degismedi: "Pengamat tidak berubah",
  okunamadi: "Pengamat tidak dapat dibaca",
  sorun: {
    no_model: "Pilih model dahulu.",
    model_not_allowed: "Model ini tidak aktif atau penyedianya tidak diizinkan.",
    locked_by_policy: "Berkas kebijakan komputer ini tidak mengizinkannya.",
  },
  uyari: {
    baslik: "Aktifkan pengamat dengan Claude?",
    ne: "Saat agen bekerja, Claude Haiku melihat apa yang mereka lakukan dan memperingatkan Anda.",
    risk: "Pemanggilan alat dan pesan terakhir dikirim ke model terpisah. Ini termasuk obrolan Codex dan Gemini; pemakaiannya dihitung ke akun Claude Anda.",
    koruma: "Perlindungan",
    korumalar: [
      "Teks melewati pemindaian rahasia dahulu.",
      "Keluaran alat tidak dikirim; teks panjang dalam pemanggilan dipotong.",
      "Pengamat tidak dapat memberi izin atau menghentikan apa pun.",
    ],
    vazgec: "Batal",
    ac: "Tetap aktifkan",
    kapat: "Tutup",
  },
  kart: "Peringatan pengamat",
  kartNotu: (model) => `${model} · hanya peringatan, pekerjaan tidak dihentikan`,
  bakamadi: {
    no_answer:
      "Pengamat tidak dapat melihat pekerjaan ini: model tidak memberi jawaban yang dapat dibaca.",
    day_limit:
      "Pengamat tidak dapat melihat pekerjaan ini: jatah 200 kali Claude untuk hari ini sudah habis.",
    model_gone:
      "Pengamat tidak dapat melihat pekerjaan ini: model lokal yang dipilih tidak aktif lagi.",
  },
};

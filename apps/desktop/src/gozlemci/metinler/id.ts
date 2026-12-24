import type { GozlemciMetinleri } from "./tr";

export const id: GozlemciMetinleri = {
  baslik: "Agen pengamat",
  ayar: "Biarkan model kedua mengamati pemanggilan alat",
  aciklama: "Ia menulis peringatan di obrolan bila ada yang mencurigakan.",
  modelYok: "Pilih model dahulu.",
  model: "Model",
  modelAciklama:
    "Dengan model lokal, tidak ada yang keluar dari komputer ini. Model yang lebih besar melihat lebih baik, tetapi lebih cepat menghabiskan jatah Anda.",
  not: "Ia hanya memperingatkan: tidak memberi izin dan tidak menghentikan perintah. Model menerima pesan terakhir dan pemanggilan alat; rahasia disembunyikan dan keluaran alat tidak dikirim.",
  sinir: "Model di luar komputer ini ditanya paling banyak 200 kali sehari.",
  politika: "Kebijakan mematikan pengamat.",
  degismedi: "Pengamat tidak berubah",
  okunamadi: "Pengamat tidak dapat dibaca",
  sorun: {
    no_model: "Pilih model dahulu.",
    model_not_allowed: "Model ini tidak aktif atau penyedianya tidak diizinkan.",
    locked_by_policy: "Berkas kebijakan komputer ini tidak mengizinkannya.",
  },
  uyari: {
    baslik: (model) => `Aktifkan pengamat dengan ${model}?`,
    ne: (model) =>
      `Saat agen bekerja, ${model} melihat apa yang mereka lakukan dan memperingatkan Anda.`,
    risk: "Pemanggilan alat dan pesan terakhir dikirim ke model ini. Ini termasuk obrolan agen lain; pemakaiannya dihitung ke akun tersebut.",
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
      "Pengamat tidak dapat melihat pekerjaan ini: jatah 200 kali untuk hari ini sudah habis.",
    model_gone: "Pengamat tidak dapat melihat pekerjaan ini: model yang dipilih tidak aktif lagi.",
  },
};

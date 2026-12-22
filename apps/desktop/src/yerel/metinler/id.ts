import type { YerelMetinleri } from "./tr";

export const id: YerelMetinleri = {
  ad: "Lokal",
  urun: "Model lokal",
  burada: "Di komputer ini",
  acikModel: (n) => `${n} model aktif`,
  kotaYok: "tanpa kuota",
  modelVeSunucu: (n, sunucular) => `${n} model · ${sunucular}`,
  bulunamadiKisa: "model tidak ditemukan",
  kapaliKisa: "pencarian nonaktif",
  acikYokKisa: "tidak ada model aktif",
  araniyor: "mencari",
  bulunamadi: "Model lokal tidak ditemukan",
  bulunamadiAciklama:
    "Phoenix hanya melihat komputer ini (127.0.0.1): Ollama, LM Studio, llama.cpp, vLLM, dan Jan. Jalankan servernya, lalu pindai ulang.",
  kapali: "Pencarian model lokal nonaktif",
  kapaliDurum: "Nonaktif",
  kapaliAciklama:
    "Belum ada server yang diperiksa. Setelah diaktifkan, hanya server di komputer ini (127.0.0.1) yang diperiksa.",
  ara: "Cari model lokal",
  acikYok: "Tidak ada model lokal yang aktif",
  acikYokAciklama: (n) =>
    `${n} model ditemukan. Aktifkan yang ingin kamu pakai; tidak ada yang dikirim ke model yang tidak kamu aktifkan.`,
  modelSec: "Pilih model",
  bulundu: (n) => `${n} model ditemukan`,
  kartBulunamadi:
    "Ollama maupun LM Studio tidak berjalan. Hanya server di komputer ini yang diperiksa.",
  hazirMetni:
    "Phoenix mengirim tulisanmu hanya ke server di komputer ini. Model hanya mengobrol dan tidak memakai alat.",
  basla: "Mulai dengan model lokal",
  ipucu: (proje) => `${proje} · hanya obrolan, tanpa alat · Enter mengirim`,
  kullanilamiyor:
    "Model lokal ini tidak aktif. Kamu bisa mengaktifkannya di halaman Akun dan model.",
  ucretsiz: "Model lokal gratis",
  bildirimler: {
    server_unreachable:
      "Server model tidak menjawab. Jalankan servernya dan kirim ulang pesanmu; sesi tetap terbuka.",
    model_missing: "Server berjalan, tetapi tidak lagi menyediakan model ini.",
    refused: "Server menolak permintaan. Mungkin modelnya tidak muat di memori.",
    cut_short: "Koneksi terputus sebelum jawaban selesai; yang sempat tiba ada di atas.",
    unreadable: "Server mengirim sesuatu yang tidak bisa dibaca; jawaban terputus di sini.",
    empty: "Model memberi jawaban kosong.",
    length_limit: "Jawaban terpotong di batas panjang. Kamu bisa memintanya melanjutkan.",
    context_full: "Pesan ini saja sudah terlalu panjang untuk model. Persingkat, lalu kirim ulang.",
    history_shortened:
      "Percakapan tidak muat di model; pesan terlama tidak ikut diperhitungkan dalam jawaban ini.",
    tool_call_ignored:
      "Model ingin memakai alat. Model lokal tidak bisa memakai alat; tidak ada yang dijalankan.",
  },
};

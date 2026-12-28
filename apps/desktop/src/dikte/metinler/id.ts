import type { DikteMetinleri } from "./tr";

export const id: DikteMetinleri = {
  sesleYaz: "Dikte",
  dil: "Bahasa dikte",
  dilAciklama: "Bahasa yang kamu ucapkan ke mikrofon di kotak pesan.",
  aciliyor: "Membuka mikrofon…",
  ilkYazi: "Mendengarkan. Kata-kata pertama mungkin perlu beberapa detik; teruslah berbicara.",
  dinliyor:
    "Mendengarkan. Teks ditulis setiap kali Anda berhenti sejenak; tekan Esc atau mikrofon untuk selesai.",
  bitiyor: "Menulis kata-kata terakhir Anda…",
  dosyaYok: (boyut) =>
    `Untuk mendikte, model pendengar harus diunduh dulu: ${boyut}, sekali saja, dari huggingface.co. Suara Anda diubah menjadi teks di komputer ini dan tidak disimpan.`,
  sorun: {
    no_microphone: "Mikrofon tidak ditemukan. Pasang mikrofon lalu coba lagi.",
    gone: "Pendengaran berhenti tiba-tiba. Yang sudah ditulis tetap ada; Anda bisa memulai lagi.",
    baslamadi: "Pendengaran tidak bisa dimulai. Coba lagi.",
  },
};

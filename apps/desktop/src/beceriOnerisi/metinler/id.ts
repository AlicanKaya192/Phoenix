import type { OneriMetinleri } from "./tr";

export const id: OneriMetinleri = {
  baslik: (ad) => `Saran keterampilan: ${ad}`,
  ne: "Agen membuat metode dari pekerjaan yang selesai. Jika tidak kamu tambahkan, tidak ada yang disimpan.",
  incele: "Tinjau",
  kapat: "Tutup teks",
  yokSay: "Abaikan",
  ekle: "Tambahkan ke Phoenix",
  eklendi: "ditambahkan",
  yokSayildi: "diabaikan",
  eklenemedi: "Keterampilan tidak ditambahkan",
  grup: "Saran keterampilan",
  ayar: "Izinkan agen menyarankan keterampilan",
  ayarAciklama:
    "Jika Claude, Codex, atau Gemini menemukan metode yang akan berguna lagi dari pekerjaan yang selesai, metode itu ditampilkan sebagai kartu di obrolan. Tidak ada yang disimpan sampai kamu menambahkannya. Berlaku untuk obrolan yang dimulai setelah ini.",
};

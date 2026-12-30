import type { SeslenmeMetinleri } from "./tr";

export const id: SeslenmeMetinleri = {
  kime: "Panggil siapa",
  onaGider: "Menerima jawaban terakhir dan tulisan Anda",
  onunlaBaslar: "Obrolan dimulai dengannya",
  hazirDegil: (ad: string) =>
    `${ad} sedang tidak tersedia. Anda dapat menghubungkannya di Pengaturan › Akun dan model.`,
  turSuruyor: "Tunggu sampai giliran ini selesai untuk memanggil agen lain.",
  eklerGitmez: "Gambar dan berkas tidak dikirim ke agen lain. Hapus lalu kirim lagi.",
};

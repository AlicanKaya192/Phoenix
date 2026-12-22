import type { NoktaMetinleri } from "./tr";

export const id: NoktaMetinleri = {
  noktalar: "Titik pemeriksaan",
  sayi: (sayi) => `${sayi} titik`,
  kapat: "Tutup titik pemeriksaan",
  neden: {
    prompt: "setelah pesan",
    tool: "setelah alat",
    before_restore: "sebelum kembali",
    before_removal: "sebelum dihapus",
    other: "manual",
  },
  phoenix: "Phoenix",
  dosya: (sayi) => (sayi === 0 ? "tidak ada perubahan" : `${sayi} berkas`),
  buNoktayaDon: "Kembali ke titik ini",
  onizleniyor: "Memeriksa apa yang akan berubah…",
  aynisi: "Folder ini sudah sama dengan titik tersebut.",
  yeniNokta: "Keadaan sekarang disimpan dulu sebagai titik baru; tidak ada catatan yang dihapus.",
  gizliler: "Berkas .env dan kunci tidak pernah masuk ke titik.",
  vazgec: "Batal",
  geriYukle: "Pulihkan",
  yukleniyor: "Memulihkan…",
  yuklendi: "Sudah dipulihkan. Keadaan sebelumnya ada di titik paling atas.",
  dokunulmadi: (sayi) =>
    `${sayi} berkas tidak disentuh: di tempatnya ada sesuatu yang tidak disimpan titik mana pun.`,
  mesgul:
    "Sebuah agen sedang bekerja di folder ini. Coba lagi setelah gilirannya selesai atau setelah Anda menghentikannya.",
  olmadi: "Tidak bisa dipulihkan.",
  okunuyor: "Membaca titik pemeriksaan…",
  okunamadi: "Titik pemeriksaan tidak bisa dibaca.",
  bos: "Belum ada titik. Di repositori git, satu titik dibuat setelah setiap pesan dan setiap alat yang mengubah berkas.",
};

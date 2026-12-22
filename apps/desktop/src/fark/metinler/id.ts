import type { FarkMetinleri } from "./tr";

export const id: FarkMetinleri = {
  degisiklikler: "Perubahan",
  sohbeteDon: "Kembali ke obrolan",
  farkiAc: "Buka diff",
  toplam: (dosya, satir) => `${dosya} berkas · ${satir}`,
  tur: { added: "baru", modified: "berubah", removed: "dihapus", renamed: "dipindah" },
  okunuyor: "Membaca perubahan…",
  depoYok: "Folder ini bukan repositori git; perubahannya tidak bisa ditampilkan.",
  okunamadi: "Perubahan tidak bisa dibaca. Apakah git terpasang dan foldernya masih ada?",
  degisiklikYok: "Tidak ada berkas yang berubah sejak commit terakhir.",
  gizli: "Berkas ini mungkin berisi kunci atau kata sandi; isinya tidak ditampilkan.",
  ikili: "Berkas biner; tidak punya baris.",
  satirYok: "Isinya tidak berubah.",
  kisaltildi: "Diff ini sangat panjang; sebagian tidak ditampilkan.",
  satiraYorum: (no, silinmis) =>
    silinmis ? `Komentari baris terhapus ${no}` : `Komentari baris ${no}`,
  satiraYaz: "Komentari baris ini",
  vazgec: "Batal",
  ekle: "Tambah komentar",
  sen: "Anda",
  duzenle: "Ubah",
  sil: "Hapus",
  yorumSayisi: (sayi) => (sayi === 0 ? "Belum ada komentar" : `${sayi} komentar`),
  yalnizcaYorumlar: "Hanya komentar Anda yang dikirim ke agen; isi diff tetap sebagai data.",
  gonder: (ajan) => `Kirim komentar ke ${ajan}`,
  gonderilemedi: "Komentar tidak bisa dikirim; semuanya masih di sini.",
  mesajBasligi: "Komentar pengguna (pada baris yang berubah):",
  mesajSatiri: (dosya, no, silinmis) =>
    silinmis ? `${dosya}, baris terhapus ${no}:` : `${dosya}, baris ${no}:`,
};

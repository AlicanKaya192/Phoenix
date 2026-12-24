import type { BeceriMetinleri } from "./tr";

const s = (sayi: number) => sayi.toLocaleString("id");
const komut = (sayi: number) => `${s(sayi)} perintah`;
const beceri = (sayi: number) => `${s(sayi)} keterampilan`;

export const id: BeceriMetinleri = {
  kutuphane: "Pustaka",
  komutlar: "Perintah",
  beceriler: "Keterampilan",
  gosterilen: "Jenis yang ditampilkan",
  komut: "Perintah",
  beceri: "Keterampilan",
  kaynak: "Sumber",
  kapsam: "Cakupan",
  kullanici: "Pengguna",
  komutSayisi: komut,
  beceriSayisi: beceri,
  ikiSayi: (komutlar, beceriler) => `${komut(komutlar)} · ${beceri(beceriler)}`,
  ara: "Cari perintah dan keterampilan",
  araIpucu: "Nama, deskripsi, atau lokasi",

  tarama: "Pemindaian pustaka",
  saltOkur: "Pemindaian hanya membaca; tidak ada file yang diubah.",
  sonTarama: (zaman) => `Pemindaian terakhir: ${zaman}`,
  yenidenTara: "Pindai lagi",
  bakiliyor: "Memeriksa folder…",
  projeler: "Folder proyek adalah folder proyek yang punya obrolan di Phoenix.",
  yalnizcaYerel:
    "Perintah dan keterampilan hanya berasal dari file di komputer ini. Tidak ada unduhan dan tidak ada toko.",
  kisaltildi: "Daftar dipersingkat: isi folder lebih banyak daripada yang diperiksa Phoenix.",
  bos: "Tidak ada perintah atau keterampilan",
  bosAciklama:
    "Claude Code, Codex, dan Gemini membacanya dari folder masing-masing: .claude/commands, .claude/skills, .codex/skills, .gemini/config/skills, dan di proyek .agents/skills. Taruh file di sana dan file itu muncul di sini.",
  komutYok: "Tidak ada perintah.",
  beceriYok: "Tidak ada keterampilan.",
  sonucYok: (aranan) => `Tidak ada yang cocok dengan “${aranan}”.`,

  sorun: {
    link: "Tautan ke tempat lain; Phoenix tidak mengikuti tautan.",
    too_large: "Terlalu besar untuk dibuka di sini.",
    not_text: "Tidak bisa dibaca sebagai teks.",
    unreadable: "Tidak bisa dibaca. Mungkin kamu tidak punya izin untuk file ini.",
    gone: "Sudah tidak ada di tempatnya. Pindai lagi.",
    read_only: "Ditandai hanya-baca; tidak bisa diubah.",
    unwritable: "Tidak bisa ditulis atau teks lama tidak bisa disimpan; file tidak berubah.",
  },
  taranamadi: "Folder tidak bisa dibaca",
  acilamadi: "File tidak bisa dibuka",
  farkAlinamadi: "Perbedaan tidak bisa ditampilkan",
  kaydedilemedi: "Tidak tersimpan",

  yerelDosya: "hanya file lokal",
  metni: (ad) => `Teks ${ad}`,
  farkiGor: "Lihat perbedaan",
  fark: "Perbedaan sebelum disimpan",
  farkEksik: (sayi) => `${s(sayi)} baris perbedaan tidak ditampilkan.`,
  sirVar: (satir) =>
    `Baris ${s(satir)} berisi sesuatu yang mirip kunci atau kata sandi. Agen membaca file ini; kalau tidak harus ada di sana, hapus sebelum menyimpan.`,
  kaydet: "Simpan",
  iptal: "Batal",
  kaydedilmedi: "Ada perubahan yang belum disimpan.",
  birak: "Buang perubahan",
  duzenlemeyeDon: "Lanjut mengedit",
  kaydedildi: "Tersimpan. Teks lama disimpan di sini:",
  degisti: "File ini berubah di disk sementara itu",
  degistiNeden: "Tidak ada yang disimpan; teks yang kamu tulis masih ada di sini.",
  yeniHaliyleKarsilastir: "Bandingkan dengan versi baru",
};

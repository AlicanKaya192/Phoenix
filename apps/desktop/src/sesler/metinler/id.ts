import type { SesMetinleri } from "./tr";

export const id: SesMetinleri = {
  grup: "Suara pemberitahuan",
  durum: { acik: "hidup", kapali: "mati" },
  aciklama: "Selama suara mati, tidak ada yang berbunyi.",
  secenekler: "Pilihan suara",
  olaylar: {
    onay: "Menunggu izin",
    bitti: "Selesai",
    hata: "Kesalahan",
    mesaj: "Pesan antaragen",
  },
  sesler: {
    "kisa-can": "Lonceng pendek",
    yumusak: "Lembut",
    "iki-vurus": "Dua ketukan",
    yok: "Tidak ada",
  },
  dinle: (olay) => `Dengarkan: ${olay}`,
  ozelZil: "Suara sendiri",
  ozelZilAciklama:
    "Hanya berkas suara yang kamu pilih di komputer ini. Alamat dan unduhan tidak diterima.",
  dosyaSec: "Pilih berkas",
  duzey: "Volume",
  sorunlar: {
    missing: "Berkas yang dipilih sudah tidak ada.",
    unreadable: "Berkas rusak atau tidak bisa dibaca.",
    too_large: "Berkas terlalu besar; paling besar 2 MB.",
    unsupported: "Hanya berkas WAV dan MP3 yang diputar.",
    failed: "Phoenix tidak bisa menjangkau berkas itu.",
  },
  hazirDonuldu: "Suara bawaan diputar sebagai gantinya.",
};

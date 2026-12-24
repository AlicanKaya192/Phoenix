import type { ResimMetinleri } from "./tr";

export const id: ResimMetinleri = {
  baslik: "Tangkapan layar",
  ayar: "Tambahkan tangkapan layar ke pesan",
  aciklama:
    "Kotak tulis mendapat tombol; gambar satu jendela yang kamu pilih ditambahkan ke pesan.",
  uyari:
    "Rahasia yang terlihat di jendela bisa sampai ke agen. Kamu melihat gambarnya dulu, tidak ada agen yang menerimanya sebelum dikirim, dan Phoenix tidak menyimpannya.",
  ekle: "Tambah tangkapan layar",
  pencereler: "Jendela yang mana?",
  bakiliyor: "Melihat jendela…",
  pencereYok: "Tidak ada jendela terbuka yang bisa ditangkap.",
  desteklenmiyor: "Tangkapan layar belum tersedia di sistem ini.",
  alinamadi: "Jendela ini tidak bisa ditangkap. Pastikan terbuka dan tidak diperkecil.",
  yerelOlmaz: "Gambar tidak bisa dikirim ke model lokal.",
  buyut: "Perbesar",
  cikar: "Hapus",
  onizleme: "Gambar yang akan diterima agen",
  kapat: "Tutup",
  gonderilmedi: "Gambarnya sudah tidak ada, pesan tidak dikirim. Hapus lalu tambahkan lagi.",
  dolu: "Satu pesan paling banyak 4 gambar.",
  gonderilen: (n) => `${n} tangkapan layar`,
};

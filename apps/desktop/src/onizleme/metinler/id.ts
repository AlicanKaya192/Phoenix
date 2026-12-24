import type { OnizlemeMetinleri } from "./tr";

export const id: OnizlemeMetinleri = {
  onizleme: "Pratinjau",
  adres: "Alamat",
  yenile: "Muat ulang",
  kapat: "Tutup pratinjau",
  yerel: "lokal",
  dis: "luar",
  kip: "Mode pratinjau",
  gezin: "Jelajahi",
  tasarim: "Desain",
  bosBaslik: "Ketik alamat servermu",
  bosAciklama:
    "Hanya halaman di komputer ini yang terbuka tanpa bertanya. Yang dimuat halaman dari luar (fon, gambar) tidak ditanyakan.",
  sec: "Klik sebuah elemen di halaman.",
  secilen: "Elemen terpilih",
  disMetin: "teks dari luar · dikirim ke agen sebagai data",
  istek: "Apa yang harus diubah?",
  nasilGider: "Tulisanmu dikirim sebagai pesan, teks elemen sebagai data.",
  sohbetYok: "Buka obrolan untuk mengirimnya.",
  ayri: "Pratinjau berjalan terpisah; tidak bisa menjangkau berkas dan izin Phoenix.",
  disBaslik: "Buka alamat luar?",
  disAciklama: "Pratinjau menuju alamat di luar komputer ini:",
  disUyari:
    "Situs itu melihat kunjunganmu dan alamat IP komputer ini. Izin hanya berlaku untuk situs ini dan pratinjau ini.",
  vazgec: "Batal",
  ac: "Buka",
  politikaKapali: "Berkas kebijakan komputer ini memblokir alamat luar.",
  acilmaz:
    "Alamat ini tidak bisa dibuka di pratinjau. Hanya halaman http dan https, dan bukan milik Phoenix sendiri.",
  acilamadi: "Pratinjau tidak bisa dibuka.",
  gonderilemedi: "Pesan tidak terkirim. Tulisanmu masih ada.",
  anlat: (ajan) => (ajan === null ? "Beri tahu agen" : `Beri tahu ${ajan}`),
};

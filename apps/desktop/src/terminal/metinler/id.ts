import type { TerminalMetinleri } from "./tr";

export const id: TerminalMetinleri = {
  terminal: "Terminal",
  yeni: "Terminal baru",
  sekmeyiKapat: (ad) => `Tutup terminal ${ad}`,
  kapat: "Tutup terminal",
  yukseklik: "Tinggi terminal",
  gormez: "Agen tidak dapat melihat atau mengetik di terminal ini",
  uzaktanAcilmaz:
    "Hanya dipakai dari jendela ini, tidak dari ponsel atau komputer lain. Phoenix tidak memberikan kuncinya kepada terminal.",
  aciliyor: "Membuka terminal…",
  acilamadi: "Terminal tidak dapat dibuka.",
  secili: (satir) => `${satir} baris dipilih`,
  maskelenir: "Yang tampak seperti rahasia disamarkan dulu.",
  sohbetYok: "Buka obrolan yang bisa kamu tulisi untuk menambahkannya.",
  cokUzun: "Pilihan terlalu panjang. Pilih lebih sedikit.",
  dolu: "Pesanmu sudah penuh. Hapus satu kutipan dulu.",
  vazgec: "Batal",
  mesajaEkle: "Tambahkan ke pesan",
  eklendi: (gizlenen) =>
    gizlenen === 0
      ? "Ditambahkan ke pesanmu."
      : `Ditambahkan ke pesanmu. ${gizlenen} nilai yang tampak rahasia disamarkan.`,
  eklenemedi: "Tidak dapat ditambahkan ke pesan.",
  kapatilsinMi: "Tutup terminal?",
  calisiyor: "Masih ada program yang berjalan di dalamnya:",
  durdur: "Hentikan program dan tutup",
  gizle: "Sembunyikan panel, biarkan program berjalan",
  uygula: "Terapkan",
};

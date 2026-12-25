import type { KolMetinleri } from "./tr";

export const id: KolMetinleri = {
  ac: "Buka utas",
  kapat: "Tutup utas",
  durdur: "Hentikan utas",
  gorev: "Tugas dari obrolan",
  cevapGeldi: (b) => `“${b}” sudah menjawab`,
  surenler: (n) => `${n} utas bekerja`,
  hepsi: "Utas obrolan ini",
  panel: (b) => `Utas: ${b}`,
  yaz: "Tulis ke utas ini",
  gonder: "Kirim",
  gitmedi: "Pesan tidak sampai ke utas. Coba lagi.",
  arac: { basladi: "Memulai utas", bakti: "Melihat utas" },
  haller: {
    calisiyor: "Bekerja",
    onay: "Menunggu izin",
    sira: "Menunggu giliran",
    askida: "Ditangguhkan",
    bitti: "Selesai",
    hata: "Gagal",
    durduruldu: "Dihentikan",
  },
};

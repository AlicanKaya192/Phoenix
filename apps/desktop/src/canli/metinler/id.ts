import type { CanliMetinleri } from "./tr";

export const id: CanliMetinleri = {
  ad: "Kode dan hasil langsung",
  kod: "Kode",
  sonuc: "Hasil",
  gizle: "Sembunyikan",
  onceki: "Sebelumnya",
  sonraki: "Berikutnya",
  kodYok: "Kode muncul di sini saat agen menulis berkas.",
  sonucYok:
    "Hasil muncul di sini saat agen menjalankan perintah. Nilai pelatihan model digambar sebagai garis.",
  calisiyor: "Berjalan…",
  ciktiYok: "Selesai tanpa keluaran.",
  olcum: (ad, sayi) => `${ad}, ${sayi} nilai`,
};

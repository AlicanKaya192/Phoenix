import type { IlerlemeMetinleri } from "./tr";

export const id: IlerlemeMetinleri = {
  ilerleme: "Kemajuan",
  guncellendi: (saat) => `diperbarui ${saat}`,
  yerinde: "Kartu ini diperbarui di tempat; tidak menambah pesan baru.",
  durum: {
    done: "selesai",
    running: "berjalan",
    stopped: "terhenti di tengah",
    pending: "menunggu",
  },
  dahaFazla: (sayi) => `${sayi} langkah lagi`,
  ajanIcerigi: "konten agen",
  agYok: "tanpa jaringan",
  dosyaYok: "tanpa file",
  izinYok: "tanpa izin",
  sayfa: (baslik) => `${baslik}: halaman yang ditampilkan agen`,
  yalitilmis:
    "Bingkai terisolasi. Isinya adalah data; bingkai ini tidak dapat mengirim pesan ke aplikasi atau membuka jendela maupun tautan.",
  engellendi: "Bingkai ingin membuka tautan luar; tautan itu tidak dibuka.",
};

import type { WebSayfasiMetinleri } from "./tr";

export const id: WebSayfasiMetinleri = {
  baslik: "Buka Phoenix di browser",
  ayar: "Izinkan tab browser",
  aciklama:
    "Kamu memakai Phoenix di sebuah tab browser di komputer ini. Phoenix sendiri harus tetap terbuka.",
  adres: "Tab baru",
  adresAciklama: (adres) => `Terbuka di ${adres}. Hanya bisa masuk lewat tombol ini.`,
  portYok: "Tidak ada port kosong. Matikan lalu nyalakan lagi.",
  ac: "Buka di browser",
  karar: "Tab boleh memberi izin dan mengubah pengaturan",
  kararAciklama:
    "Selama ini mati, kartu izin dan pengaturan hanya kamu jawab di jendela Phoenix. Jika dinyalakan, siapa pun di depan tab bisa memberi izin atas namamu.",
  sekmeler: (sayi) => `${sayi} tab diizinkan`,
  sekmelerAciklama: "Tab yang dikeluarkan menutup obrolannya; untuk masuk lagi, buka ulang.",
  cikar: "Keluarkan semua",
  uyari: {
    baslik: "Izinkan tab browser",
    ne: "Tab yang kamu buka membaca obrolanmu, menulis pesan, dan memulai obrolan baru.",
    risk: "Selama tab dibiarkan terbuka, siapa pun yang duduk di depan komputer bisa melihat obrolanmu.",
    koruma: "Perlindungan",
    korumalar: [
      "Hanya 127.0.0.1; perangkat lain di jaringan tidak bisa terhubung",
      "Tab masuk dengan alamat yang berlaku sekali dan selama satu menit",
      "Halaman web dan program lain tidak bisa masuk",
      "Izin dan pengaturan tetap di jendela Phoenix, kecuali kamu juga membukanya",
    ],
    vazgec: "Batal",
    ac: "Nyalakan",
    kapat: "Tutup",
  },
  okunamadi: "Pengaturan browser tidak bisa dibaca",
  degismedi: "Pengaturan browser tidak berubah",
  acilamadi: "Tab tidak bisa dibuka",
  sorun: {
    locked_by_policy: "Berkas kebijakan komputer ini tidak mengizinkannya.",
    not_open: "Halaman sedang tertutup. Matikan lalu nyalakan lagi.",
    no_files: "Berkas halaman tidak ditemukan. Mulai ulang Phoenix.",
  },
  politika: "Kebijakan mematikan tab browser.",
  denetimKarar: "tab bisa memberi izin",
  sekme: {
    penceredeCevapla: "Jawab di jendela Phoenix",
    pencerede: "Ini dilakukan di jendela Phoenix.",
    yetki: (yol) =>
      `Tab ini membaca dan menulis obrolan. Untuk memakai izin dan pengaturan juga di sini, izinkan di jendela Phoenix pada ${yol}.`,
    kabuk: "Yang membuka jendela di komputer tidak berjalan di browser.",
    kapat: "Tutup",
    disarida: "Tab ini belum diizinkan masuk",
    disaridaAciklama: (yol) =>
      `Di jendela Phoenix, buka ${yol} lalu tekan “Buka di browser”. Alamatnya berlaku sekali; memuat ulang tab tidak mengeluarkannya.`,
    kopuk: "Phoenix tidak bisa dijangkau",
    kopukAciklama:
      "Mungkin Phoenix tertutup atau akses browser dimatikan. Buka Phoenix, lalu buka lagi tab ini dari sana.",
  },
};

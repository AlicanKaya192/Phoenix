import type { EkMetinleri } from "./tr";

export const id: EkMetinleri = {
  hazir: "Perintah siap pakai",
  komutlar: {
    goruntu: "Ambil tangkapan layar",
    masaustu: "Tampilkan desktop",
    indirilenler: "Buka Unduhan",
    belgeler: "Buka Dokumen",
    sessiz: "Matikan suara",
    duraklat: "Jeda musik",
    kilitle: "Kunci komputer",
  },
  ipucu: "Bisa juga ditulis atau diucapkan dalam bahasa Inggris: “volume to 30”, “open Paint”.",
  olmadi: "Tidak bisa dilakukan.",
  pano: "Riwayat papan klip",
  panoBos: "Anda belum menyalin apa pun.",
  maskeli: "•••• disembunyikan",
  kopyala: "Salin lagi",
  unut: "Hapus dari daftar",
  hepsiniUnut: "Bersihkan riwayat",
  yapilacaklar: "Daftar tugas",
  listeBos: "Daftar Anda kosong.",
  yeniSatir: "Tugas baru",
  ekle: "Tambah",
  sil: "Hapus",
  listeDolu: "Daftar menampung paling banyak 50 baris. Hapus satu dulu.",
  gizli: "teks disembunyikan",
  ayar: {
    grup: "Tambahan di pulau",
    bildirimler: "Notifikasi aplikasi lain",
    bildirimlerAciklama: "Saat aplikasi pilihan Anda punya notifikasi, itu muncul di pulau.",
    programYok: "Saat ini tidak ada aplikasi dengan notifikasi. Begitu ada, akan muncul di sini.",
    izinYok:
      "Windows tidak mengizinkan notifikasi dibaca. Anda bisa mengizinkannya di Pengaturan Windows, Privasi, Notifikasi.",
    yenile: "Segarkan",
    metniGizle: "Sembunyikan isi notifikasi",
    metniGizleAciklama:
      "Pulau hanya menampilkan nama aplikasi dan jumlahnya. Kode masuk tetap disembunyikan meskipun ini dimatikan.",
    pano: "Riwayat papan klip",
    panoAciklama: "Salin lagi salinan terakhir Anda dari pulau.",
    yapilacaklar: "Daftar tugas",
    yapilacaklarAciklama:
      "Daftar singkat Anda ada di pulau dan tidak pernah keluar dari komputer ini.",
    uyari: {
      panoBaslik: "Nyalakan riwayat papan klip?",
      panoNe:
        "Yang Anda salin, termasuk kata sandi, bisa tersimpan di riwayat selama Phoenix terbuka.",
      bildirimBaslik: "Tampilkan notifikasi di pulau?",
      bildirimNe: "Phoenix membaca notifikasi Windows dari aplikasi yang Anda pilih.",
      ac: "Nyalakan",
      panoKoruma: [
        "Salinan yang ditandai pribadi dilewati",
        "Teks yang mirip kunci tidak disimpan dan tampil tersembunyi",
        "Riwayat tidak pernah ditulis ke file dan hilang saat Phoenix ditutup",
      ],
      bildirimKoruma: [
        "Hanya aplikasi yang Anda pilih",
        "Notifikasi tidak disimpan dan tidak diberikan ke agen",
        "Teks awalnya disembunyikan",
      ],
    },
  },
  sonKopya: (sayi) => `${sayi} salinan terakhir`,
  bittiSayisi: (biten, hepsi) => `${biten} dari ${hepsi} selesai`,
  eklendi: (metin) => `Ditambahkan ke daftar: ${metin}`,
  yeniBildirim: (program, sayi) => `${program} · ${sayi} notifikasi baru`,
};

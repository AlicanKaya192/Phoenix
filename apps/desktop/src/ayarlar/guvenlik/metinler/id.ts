import type { GuvenlikMetinleri } from "./tr";

export const id: GuvenlikMetinleri = {
  kapalilar: {
    baslik: "Tertutup bagi agen",
    aciklama: "Semua ini awalnya tertutup. Setelah dibuka pun, agen tetap bertanya setiap kali.",
    soru: "Buka ini untuk agen?",
    ac: "Buka",
    acikDurumu: "terbuka bagi agen",
    turler: {
      terminals: {
        ad: "Terminal",
        acarsa: "Agen bisa menjalankan perintah di sana tanpa ditahan aturan perintahmu.",
      },
      file_explorer: {
        ad: "File Explorer",
        acarsa:
          "Agen bisa membuka, memindahkan, dan menghapus file apa pun di komputermu dari sana.",
      },
      system_settings: {
        ad: "Pengaturan sistem",
        acarsa:
          "Agen bisa mengubah pengaturan Windows, registri, dan Task Manager, serta melihat pertanyaan Windows kepadamu.",
      },
      password_managers: {
        ad: "Pengelola kata sandi",
        acarsa: "Agen bisa membaca kata sandi yang tampil di layar.",
      },
      other_agents: {
        ad: "Aplikasi AI lain",
        acarsa: "Agen bisa memberi izin kepada agen di sana atas namamu.",
      },
      phoenix: {
        ad: "Phoenix sendiri",
        acarsa:
          "Agen bisa menyetujui kartu izinnya sendiri dan merusak pengaturan serta catatan obrolan Phoenix.",
      },
      sign_in_files: {
        ad: "File masuk para agen",
        acarsa: "Agen bisa membaca data masuk akun Claude, Codex, dan Gemini milikmu.",
      },
      password_fields: {
        ad: "Kotak kata sandi",
        acarsa:
          "Agen bisa mengetik di kotak kata sandi program lain. Yang diketik terlihat di catatan obrolan.",
      },
      system_keys: {
        ad: "Pintasan sistem",
        acarsa:
          "Agen bisa berpindah ke program yang tidak kamu izinkan dengan Alt+Tab atau Ctrl+Shift+Esc.",
      },
    },
  },
  yineDeSor: "Tetap tanyakan",
  sirDosyasi: "Sebelum file kunci dan kata sandi dibaca",
  sirDosyasiAciklama:
    "File seperti .env, .npmrc, dan *.pem. Jika dimatikan, agen membacanya tanpa bertanya dan isinya dikirim ke model.",
  sesleZarar: "Sebelum menghapus, membayar, atau mengirim yang Anda minta lewat suara",
  sesleZararAciklama:
    "Jika dimatikan, yang Anda minta lewat suara dikerjakan di komputer ini tanpa bertanya, meskipun tidak bisa dibatalkan.",
  sesleArama: "Pencarian web dalam obrolan suara",
  sesleAramaAciklama:
    "Phoenix sendiri tidak menanyakannya. Jika dimatikan, hook yang Anda tambahkan ke program agen juga tidak bertanya.",
  kayitliIzinler: "Izin tersimpan",
  kapaliGelir: "Izin tersimpan · mati secara bawaan",
  kaydetmeyeIzinVer: "Izinkan menyimpan aturan dari kartu izin",
  kaydetmeyeIzinVerAciklama: "Aturan tersimpan menjalankan perintah yang cocok tanpa bertanya.",
  kayitliIzin: (sayi) => `${sayi} izin tersimpan`,
  ornekNotu: "contoh: saat sakelar menyala",
  uygulanmiyor: "sakelar mati: saat ini tidak berlaku",
  kalip: "Pola",
  arac: "Alat",
  proje: "Proyek",
  sure: "Sisa waktu",
  kabuk: "Shell",
  saatKaldi: (saat) => `sisa ${saat} jam`,
  dakikaKaldi: (dakika) => `sisa ${dakika} menit`,
  kaldir: "Hapus",
  izniKaldir: (kalip) => `Hapus: ${kalip}`,
  kayitNotu:
    "Izin tersimpan hanya berlaku untuk proyek, alat, dan pola masukannya, lalu berakhir. Perintah destruktif dan aturan larangan tidak pernah bisa dilewatinya.",
  kayitlarOkunamadi: "Izin tersimpan tidak bisa dibaca",
  izinKaldirilamadi: "Izin tidak bisa dihapus",

  guvenlikDenetimi: "Pemeriksaan keamanan",
  henuzDenetlenmedi: "Belum diperiksa",
  sonDenetim: (zaman) => `Pemeriksaan terakhir: ${zaman}`,
  simdiDenetle: "Periksa sekarang",
  denetlenemedi: "Tidak bisa diperiksa",
  madde: (sayi) => `${sayi} butir`,
  uyari: (sayi) => `${sayi} peringatan`,
  ayarGevsetildi: (sayi) => `${sayi} pengaturan dilonggarkan`,
  yalnizBuBilgisayar: "Inti hanya mendengarkan di 127.0.0.1",
  baskalariErisebilir: "Inti mendengarkan di alamat yang bisa dijangkau komputer lain",
  kayitSifreli: "Catatan terenkripsi",
  kayitSifresiz: "Catatan tidak terenkripsi",
  kayitBakilamadi: "Tidak bisa melihat apakah catatan terenkripsi",
  klasorKapali: "Folder aturan dan catatan tertutup bagi agen",
  klasorKapaliAyrinti: "panggilan yang menyebut folder itu ditolak",
  klasorAcik: "Folder aturan dan catatan terbuka bagi agen",
  acik: "menyala",
  kapali: "mati",
  yeniKurulumdaki: "seperti pada pemasangan baru",
  dahaSiki: "lebih ketat daripada pemasangan baru",
  gevsetildi: "dilonggarkan",
  baziIslemlerSorulmaz: "sebagian tindakan berjalan tanpa bertanya",
  hicbirIslemSorulmaz: "tidak ada tindakan yang ditanyakan",
  gecerliIzin: (sayi) => `${sayi} izin berlaku`,
  uygulanmayanIzin: (sayi) => `${sayi} tersimpan, tidak berlaku`,
  yedekAnahtari: "Kunci cadangan",
  anahtarAktarilmadi: "belum pernah diekspor",
  anahtarAktarildi: (zaman) => `diekspor: ${zaman}`,
  ayaraGit: "Buka pengaturan",
  denetimNotu:
    "Pemeriksaan hanya membaca; hasilnya tetap di layar ini. Pengaturan dianggap dilonggarkan bila lebih jarang bertanya daripada pemasangan baru.",

  tanilamaPaketi: "Paket diagnostik",
  tanilamaAciklama:
    "Membuat berkas untuk melaporkan masalah. Tidak diunggah ke mana pun; periksa dulu sebelum membagikannya.",
  paketiOlustur: "Buat paket",
  sonBirSaat:
    "Peristiwa satu jam terakhir · hanya jenis, waktu, nama alat, keputusan, dan tanda galat",
  surumVeAyarlar: "Versi dan ringkasan pengaturan",
  paketteYok: "Pesanmu, perintah, jalur berkas, dan isi berkas: tidak ada di paket",
  paketKaydedildi: "Paket tersimpan.",
  paketKaydedilemedi: "Paket tidak bisa disimpan",
};

import type { EklentiMetinleri } from "./tr";

export const id: EklentiMetinleri = {
  baslik: "Plugin terpasang",
  ozet: (sayi, acik) => `${sayi} plugin · ${acik} aktif`,
  denetim: (sayi) => (sayi === 0 ? "Tidak ada plugin yang aktif" : `Plugin aktif: ${sayi}`),
  okunuyor: "Membaca plugin…",
  okunamadi: "Plugin tidak bisa dibaca.",
  yenidenDene: "Coba lagi",
  olmadi: "Phoenix tidak bisa melakukannya. Coba lagi.",
  mcpyeGit: "Server MCP dan akun",
  klasordenKur: "Pasang dari folder",
  bos: "Belum ada plugin terpasang",
  bosAciklama:
    "Plugin adalah program kecil yang dipasang dari folder di komputermu: melakukan sesuatu saat pekerjaan selesai, atau memberi agen alat.",
  not: "Plugin adalah program terpisah; kodenya tidak berjalan di dalam Phoenix. Saat agen memanggil alatnya, kamu ditanya seperti biasa.",
  kaynak:
    "Plugin hanya dipasang dari folder di komputer ini; Phoenix tidak mengunduh plugin. Plugin baru datang dalam keadaan mati.",
  dosya: "File deskripsi",
  ad: "Nama",
  surum: "Versi",
  yayimci: "Pembuat",
  dosyaSayisi: "File",
  dinler: "Pendengar",
  arac: "Alat",
  yazan: (kim) => `Oleh ${kim}`,
  secenekler: (ad) => `${ad}: opsi`,
  izinleriDegistir: "Ubah izin",
  degerleriGir: "Isi nilai",
  kaldir: "Hapus",
  ajan: {
    ad: "Agen plugin",
    urun: "Agen milik plugin",
    baslik: "Agen",
    sormayabilir: "bisa bertindak tanpa izin",
    aciklama:
      "Agen yang dibawanya adalah program orang lain: ia bisa mengubah file dan menjalankan perintah tanpa bertanya. Phoenix hanya menanyakan yang ditanyakannya dan menampilkan di obrolan apa yang dilakukannya.",
    kapali:
      "Plugin yang membawa agen obrolan ini mati atau sudah dihapus. Nyalakan pluginnya dan obrolan berlanjut.",
  },
  istekler: "Yang dimintanya",
  istek: {
    olay: (olaylar) => `Diberi tahu: ${olaylar}`,
    okur: "Membaca tulisan di obrolan",
    yazar: "Menulis pesan ke obrolan",
    arac: "Memberi agen alat",
    ajan: "Membawa agennya sendiri",
    site: (site) => `Internet: ${site}`,
    deger: (ad) => `Nilai: ${ad}`,
  },
  olaylar: {
    session_started: "obrolan dimulai",
    turn_started: "agen mulai bekerja",
    waiting_for_you: "menunggu jawabanmu",
    turn_finished: "pekerjaan selesai",
    turn_failed: "pekerjaan terputus",
    session_ended: "obrolan ditutup",
  },
  izinYok: "tidak diizinkan",
  zorlanamaz: "tidak bisa dijamin",
  zorlanamazAciklama:
    "Baris bertanda “tidak bisa dijamin” hanyalah pernyataan plugin itu sendiri; Phoenix tidak bisa mengontrol ke mana program pergi di internet.",
  durum: {
    off: "mati",
    ready: "aktif",
    running: "berjalan",
    ended: "berhenti",
    not_started: "tidak dimulai",
    wrote_too_often: "dihentikan",
    changed: "file berubah",
  },
  durumAciklama: {
    ended: (kod) =>
      kod === null ? "Program menutup sendiri." : `Program menutup sendiri (kode ${kod}).`,
    not_started:
      "Program tidak bisa dimulai. Mungkin program yang dibutuhkannya belum terpasang di komputer ini.",
    wrote_too_often: "Dihentikan karena menulis lebih dari 60 pesan dalam satu jam.",
    changed: (dosya) =>
      `File “${dosya}” berubah sejak dipasang. Jika kamu memercayainya, pasang lagi dari foldernya.`,
  },
  yenidenBaslat: "Mulai lagi",
  kur: {
    baslik: "Pasang plugin dari folder",
    klasor: "Folder",
    sec: "Pilih folder",
    baska: "Folder lain",
    okunuyor: "Membaca folder…",
    yerine: (eski) => `Menggantikan versi ${eski}; izinnya akan ditanyakan lagi.`,
    kapaliGelir:
      "Plugin datang dalam keadaan mati; saat menyalakannya kamu memilih apa yang boleh dilakukannya.",
    kur: "Pasang",
  },
  ac: {
    baslik: (ad) => `Nyalakan ${ad}`,
    risk: "Program ini berjalan di komputermu dengan hak aksesmu: bisa membaca filemu dan mengakses internet. Jangan nyalakan jika kamu tidak memercayai pembuatnya.",
    izinler: "Yang boleh dilakukannya",
    okur: "Membaca tulisan di obrolan",
    okurAciklama: "Plugin melihat pesanmu dan jawaban agen di semua obrolan.",
    yazar: "Menulis pesan ke obrolan",
    yazarAciklama:
      "Pesan yang ditulisnya membuat agen bekerja dan diawali nama plugin. Agen bekerja dengan pengaturan izinmu.",
    ac: "Nyalakan",
    kaydet: "Simpan",
  },
  deger: {
    baslik: (ad) => `${ad}: nilai`,
    aciklama: "Disimpan di penyimpanan kunci sistem dan hanya diberikan kepada plugin ini.",
    kayitli: "tersimpan",
    yok: "belum diisi",
    kaydet: "Simpan",
  },
  kaldirma: {
    baslik: (ad) => `Hapus ${ad}?`,
    ne: "Salinannya di Phoenix, izinnya, dan nilai yang tersimpan akan dihapus. Folder asal pemasangannya tidak disentuh.",
    kaldir: "Hapus",
  },
  ret: {
    unknown: "Plugin ini tidak ada lagi di daftar.",
    folder_unreadable: "Folder tidak bisa dibaca.",
    no_plugin_file: "Folder ini tidak punya file phoenix-eklenti.json; ini bukan plugin Phoenix.",
    made_for_newer: "Plugin ini ditulis untuk Phoenix yang lebih baru.",
    id_invalid:
      "Pengenal plugin tidak sesuai: boleh huruf, angka, - dan _, dan tidak boleh diawali “phoenix”.",
    name_taken: "Kamu punya server MCP dengan nama yang sama. Ganti dulu namanya.",
    asks_nothing: "Plugin ini tidak melakukan apa pun: tidak punya pendengar, alat, maupun agen.",
    too_large: "Folder terlalu besar: paling banyak 500 MB dan 20.000 file yang bisa dipasang.",
    secret_in_text:
      "Ada kata sandi atau kunci yang terlihat di file deskripsi. Pembuatnya harus memindahkannya ke daftar “secrets”.",
    not_what_was_seen: "Folder berubah setelah kamu melihatnya. Lihat lagi.",
    vault_failed: "Penyimpanan kunci sistem tidak menerima nilai itu.",
    copy_failed: "File tidak bisa disalin. Periksa apakah masih ada ruang di disk.",
  },
  retAyrinti: {
    file_not_understood: (neden) => `File deskripsi tidak dipahami: ${neden}`,
    command_invalid: (komut) => `Program yang dijalankannya tidak ditemukan: ${komut}`,
    value_name_invalid: (ad) => `Nilai tidak sesuai: ${ad}`,
    link_inside: (dosya) =>
      `Di dalam folder ada tautan yang mengarah ke tempat lain: ${dosya}. Folder seperti itu tidak dipasang.`,
    changed: (dosya) =>
      `File “${dosya}” berubah sejak dipasang. Pasang lagi plugin dari foldernya.`,
    value_missing: (ad) => `Isi dulu nilai ${ad}.`,
  },
};

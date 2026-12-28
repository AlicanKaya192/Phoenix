import type { McpMetinleri } from "./tr";

export const id: McpMetinleri = {
  sunucular: "Server",
  ozet: (n, acik) => `${n} server · ${acik} aktif`,
  iceAktar: "Impor",
  sunucuEkle: "Tambah server",
  sutunSunucu: "Server",
  sutunDurum: "Status",
  sutunDeneme: "Uji terakhir",
  sutunEylem: "Uji, aktifkan, atau nonaktifkan",
  onayli: "disetujui",
  onaysiz: "belum disetujui",
  denenmedi: "belum diuji",
  denenemez: "tidak bisa diuji",
  cevapYok: (zaman) => `tidak ada jawaban · ${zaman}`,
  aracSayisi: (n, zaman) => `${n} alat · ${zaman}`,
  dene: "Uji",
  deneAdi: (ad) => `${ad}: uji`,
  duzenleAdi: (ad) => `${ad}: ubah`,
  degisti: "Perintahnya berubah. Tidak akan berjalan sampai kamu menyetujuinya lagi.",
  inceleVeOnayla: "Tinjau dan setujui",
  degerYok: (adlar) => `Belum ada nilai untuk ${adlar}. Server tetap nonaktif sampai diisi.`,
  degeriGir: "Isi nilainya",
  bos: "Belum ada server",
  bosAciklama:
    "Sebelum kamu menambah atau mengimpor, tidak ada yang berjalan dan tidak ada berkas pengaturan yang dibaca.",

  hesapBagla: "Hubungkan akun",
  hesapBasligi: (ad) => `Akun ${ad}`,
  baglaAdi: (ad) => `Hubungkan akun ${ad}`,
  bagla: "Hubungkan",
  hesapAciklama:
    "Halaman masuk milik layanan itu terbuka di browsermu. Phoenix tidak pernah melihat kata sandimu; kunci yang diterima disimpan di gantungan kunci komputer ini dan tidak diberitahukan ke agen.",
  hesapRiski:
    "Teks yang diberikan agen ke alat dikirim ke layanan itu, dan agen bisa meminta apa pun yang boleh dilakukan akunmu di sana. Setiap panggilan alat melewati aturan izin.",
  baskaHizmet: "Alamat MCP layanan lain",
  girisBekleniyor: (ad) =>
    `Masuk dan beri izin di halaman ${ad} yang terbuka di browser. Setelah itu jendela ini tertutup sendiri.`,
  sayfayiAc: "Buka lagi halamannya",
  sayfadaDonus: "Kamu bisa kembali ke Phoenix dan menutup tab ini.",
  hesapBagli: "akun terhubung",
  baglantiyiKes: "Putuskan",
  baglantiyiKesAdi: (ad) => `${ad}: putuskan akun`,
  hesapBitti: "Akun sudah keluar. Agen tidak bisa memakainya sampai kamu menghubungkannya lagi.",
  yenidenBagla: "Hubungkan lagi",

  neredeDurur: "Disimpan di mana",
  tanimlar: "Daftar server",
  tanimlarAciklama: "Di catatan terenkripsi Phoenix. Berkas pengaturan milik CLI tidak disentuh.",
  sirlar: "Rahasia dalam variabel lingkungan",
  sirlarAciklama:
    "Disimpan di penyimpanan kunci sistem; disamarkan di layar, tidak pernah masuk catatan.",
  herZamanAcik: "selalu aktif",
  not: "Setiap panggilan alat dari server melewati aturan izin. Agen tidak bisa mengubah daftar ini; jika perintah, argumen, atau nama variabel berubah, server perlu persetujuanmu lagi.",
  sonrakiOturum:
    "Perubahan daftar berlaku untuk sesi baru; sesi yang sedang berjalan tidak terpengaruh.",
  kimlereVerilir:
    "Server yang aktif diberikan ke sesi Claude, Codex, dan Gemini. Alamat yang butuh nilai header hanya diberikan ke Claude; yang lain harus diberi tahu nilainya langsung.",

  duzenleBaslik: (ad) => `Ubah ${ad}`,
  ad: "Nama",
  ajan: "Agen",
  yalnizcaClaude: "Hanya Claude",
  komutYaDaAdres: "Perintah atau alamat",
  komutYardimi:
    "Perintah tidak dibaca shell: ~, $, dan | diteruskan apa adanya. Beri tanda kutip pada argumen yang mengandung spasi.",
  degiskenler: "Variabel lingkungan",
  basliklar: "Header",
  degiskenAdi: (sira) => `Nama variabel ${sira}`,
  degiskenDegeri: (sira) => `Nilai variabel ${sira}`,
  kayitliDeger: "tersimpan, ketik untuk mengganti",
  degiskenEkle: "Tambah variabel",
  baslikEkle: "Tambah header",
  degiskeniCikar: (sira) => `Keluarkan variabel ${sira}`,
  degerYardimi:
    "Nilai disimpan di penyimpanan kunci sistem. Setelah disimpan, nilainya juga tidak tampil di sini.",
  tirnakAcik: "Tanda kutip belum ditutup.",
  onayDusecek:
    "Menyimpan akan mencabut persetujuan dan menonaktifkan server; kamu meninjaunya lagi saat mengaktifkan.",
  ekle: "Tambah",
  kaydet: "Simpan",
  kaldir: "Hapus",
  kaldirOnay: "Hapus beserta nilainya",
  kaldirAdi: (ad) => `Hapus: ${ad}`,
  kaldirBasligi: (ad) => `Hapus ${ad}?`,
  kaldirAciklama:
    "Akun yang terhubung dan nilai yang disimpan Phoenix juga dihapus. Agen tidak bisa memakainya lagi; kamu bisa menambahkannya kembali.",
  iptal: "Batal",
  kapat: "Tutup",

  onayBasligi: (ad) => `Aktifkan ${ad}?`,
  onayKomut: "Selama aktif, sesi baru menjalankan perintah ini di komputer ini dengan akunmu:",
  onayAdres: "Selama aktif, sesi baru tersambung ke alamat ini:",
  onayRiskKomut:
    "Program ini bisa mengakses berkasmu dan jaringan. Phoenix menanyakan panggilan alatnya, tetapi tidak bisa mengawasi programnya sendiri.",
  onayRiskAdres: "Yang diberikan agen kepada alat dikirim ke alamat ini.",
  ortam: "Variabel",
  gonderilenBasliklar: "Header",
  anahtarliktan: "nilai dari penyimpanan kunci",
  onaylaVeAc: "Setujui dan aktifkan",

  deneBasligi: (ad) => `Uji ${ad}`,
  deneMetni: "Perintah ini akan berjalan sekarang di komputer ini dengan akunmu:",
  deneRiski:
    "Selama berjalan, server bisa mengakses berkasmu dan jaringan. Server dihentikan begitu daftar alat diterima.",
  calistir: "Jalankan",
  calisiyor: "Berjalan…",
  araclar: (n) => `${n} alat`,
  dahasiVar: "Daftarnya masih berlanjut; hanya awalnya yang ditampilkan.",
  aracYok: "Server menjawab tetapi tidak menyediakan alat.",
  aracNotu: "Nama dan keterangannya ditulis oleh server.",

  iceAktarBasligi: "Impor server",
  okunuyor: "Membaca berkas…",
  dosyaYok: "Berkasnya tidak ada.",
  dosyaOkunamadi: "Berkas tidak bisa dibaca.",
  dosyadaSunucuYok: "Tidak ada server di berkas ini.",
  zatenEkli: "sudah ditambahkan",
  okunamayanTanim:
    "Memakai pengaturan yang tidak didukung Phoenix (seperti $NAME, sse, atau proses masuk).",
  aktarinca: "Saat mengimpor",
  aktarmaKurallari: [
    "Server masuk dalam keadaan nonaktif dan belum disetujui",
    "Perintah lengkapnya ditampilkan sebelum berjalan",
    "Nilai variabel disalin ke penyimpanan kunci",
    "Berkas asalnya tidak berubah",
  ],
  aktar: (n) => `Impor (${n})`,

  acilamadi: (adlar) => `Server MCP tidak terbuka: ${adlar}. Sesi berlanjut tanpa alatnya.`,
  denetim: (n) => (n === 0 ? "Tidak ada server MCP yang aktif" : `Server MCP aktif: ${n}`),
  ret: {
    unknown: "Server ini sudah tidak ada di daftar.",
    name_invalid:
      "Nama paling panjang 32 karakter: huruf Inggris, angka, tanda hubung, dan garis bawah tunggal.",
    name_reserved: "Nama ini dicadangkan. Pilih yang tidak diawali “phoenix”.",
    name_taken: "Sudah ada server dengan nama ini.",
    command_missing: "Tulis perintah atau alamat.",
    command_not_absolute:
      "Tulis nama programnya saja (seperti npx) atau jalur lengkapnya. Jalur relatif terhadap folder bisa menjalankan program lain dari proyek.",
    text_invalid:
      "Perintah terlalu panjang, atau berisi baris baru atau karakter yang tidak terlihat.",
    secret_in_text:
      "Sepertinya ada kata sandi atau kunci dalam perintah atau alamat, dan siapa pun bisa melihatnya di sana. Isikan sebagai variabel.",
    address_not_allowed:
      "Hanya alamat yang diawali https:// atau http://127.0.0.1, tanpa nama pengguna dan kata sandi.",
    not_what_was_seen: "Server berubah saat kamu melihatnya. Lihat lagi lalu coba kembali.",
    vault_failed: "Penyimpanan kunci sistem tidak menerima atau tidak memberikan nilainya.",
    sign_in_not_offered: "Alamat ini tidak menyediakan masuk dengan akun.",
    sign_in_needs_registration:
      "Layanan ini hanya menerima aplikasi yang sudah didaftarkan sebelumnya; akunmu tidak bisa dihubungkan dari sini.",
    sign_in_unreachable: "Layanan tidak bisa dijangkau. Periksa koneksimu lalu coba lagi.",
    sign_in_not_safe:
      "Keterangan masuk dari alamat ini tidak cocok satu sama lain. Karena tidak aman, tidak dihubungkan.",
    sign_in_refused: "Masuk tidak diizinkan.",
    sign_in_timed_out: "Masuk tidak selesai dalam sepuluh menit. Coba lagi.",
    sign_in_given_up: "Masuk dibatalkan.",
  },
  retAdli: {
    variable_invalid: (ad) => `“${ad}” tidak bisa menjadi nama variabel atau header.`,
    variable_repeated: (ad) => `“${ad}” tertulis dua kali.`,
    value_invalid: (ad) =>
      `Nilai “${ad}” terlalu panjang atau berisi karakter yang tidak bisa dipakai.`,
    value_missing: (ad) => `“${ad}” belum punya nilai. Server tidak terbuka tanpanya.`,
  },
  deneme: {
    program_not_found:
      "Program tidak ditemukan. Pastikan sudah terpasang dan namanya ditulis dengan benar.",
    argument_not_safe: (parametre) =>
      `Program ini adalah skrip Windows (.cmd atau .bat); argumen “${parametre}” tidak bisa diteruskan dengan aman. Tidak dijalankan.`,
    not_started: "Server tidak bisa dijalankan.",
    ended: (kod) =>
      kod === null
        ? "Server tertutup tanpa menjawab."
        : `Server tertutup tanpa menjawab (kode keluar ${kod}).`,
    timed_out: "Server tidak menjawab dalam satu menit dan dihentikan.",
    too_much_output: "Server menulis terlalu banyak dan dihentikan.",
    not_understood: "Jawabannya bukan dari server MCP.",
    address_not_tried: "Server di sebuah alamat tidak bisa diuji dari sini.",
  },
};

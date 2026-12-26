import type { KasaMetinleri } from "./tr";

export const id: KasaMetinleri = {
  baslik: "Brankas isi otomatis",
  aciklama:
    "Agen mengisi formulir masuk di browsernya sendiri setelah kamu setuju. Agen tidak melihat nama pengguna atau kata sandimu.",
  tarayiciKapali: "Browser agen nonaktif. Brankas hanya bekerja saat browser itu aktif.",
  kayitlar: "Data masuk",
  kayitYok: "Belum ada data masuk.",
  kapaliyken: "Data masuk tidak bisa ditambahkan saat brankas nonaktif.",
  kayitEkle: "Tambah data masuk",
  ad: "Nama data masuk",
  adNotu: "Agen melihat nama ini.",
  site: "Situs",
  kullanici: "Nama pengguna",
  parola: "Kata sandi",
  kullaniciAdi: "nama pengguna",
  parolasi: "kata sandi",
  kaydet: "Simpan",
  vazgec: "Batal",
  kaldir: "Hapus",
  yerelNot:
    "Situs di komputer ini bisa saja ditulis oleh agen sendiri. Jangan pakai kata sandi yang kamu gunakan di tempat lain.",
  sonDoldurmalar: "Pengisian terakhir",
  yersiz: "alamat tidak dikenal",
  korumalar: "Perlindungan",
  okunamadi: "Brankas tidak bisa dibaca",
  degismedi: "Brankas tidak berubah",
  kaydiKaldir: (ad: string) => `${ad}: hapus`,
  silme: {
    baslik: "Hapus data masuk",
    metin: (ad: string) =>
      `Nama pengguna dan kata sandi ${ad} dihapus dari komputer ini. Ini tidak bisa dibatalkan.`,
  },
  sonuclar: {
    filled: "diisi, kamu setuju",
    no_login: "tidak diisi: tidak ada data masuk untuk situs ini",
    sent_elsewhere: "tidak diisi: formulir dikirim ke situs lain",
  },
  koruma: [
    {
      ad: "Nilainya ada di penyimpanan kata sandi komputer ini",
      aciklama: "Tidak ditulis ke file atau cadangan Phoenix.",
    },
    {
      ad: "Agen tidak melihat nilainya",
      aciklama: "Nilainya disembunyikan di teks halaman, catatan obrolan, dan tangkapan layar.",
    },
    { ad: "Kamu ditanya setiap kali", aciklama: "Persetujuanmu hanya berlaku untuk sekali itu." },
    {
      ad: "Tidak pernah diisi di situs lain",
      aciklama:
        "Tidak ada yang diisi jika halaman, atau alamat tujuan formulir, bukan situs yang kamu simpan.",
    },
  ],
  uyari: {
    baslik: "Aktifkan brankas isi otomatis",
    risk: "Agen tidak melihat nilainya, tetapi situs yang diisi menerimanya. Nama situs yang salah ketik memberikan kata sandimu ke situs itu.",
    ac: "Aktifkan",
  },
  redler: {
    off: "Aktifkan brankas dulu.",
    bad_name: "Beri nama paling panjang 60 huruf.",
    same_name: "Situs ini sudah punya data masuk dengan nama itu.",
    bad_place: "Tulis nama situs, misalnya contoh.com atau localhost:5173.",
    no_value: "Tulis nama pengguna atau kata sandi.",
    bad_value: "Nilai ini terlalu panjang atau berisi karakter yang tidak bisa diisi di formulir.",
    too_many: "Brankas penuh. Hapus satu data masuk dulu.",
    vault_failed: "Penyimpanan kata sandi komputer ini tidak merespons. Coba lagi.",
  },
  kart: {
    kayit: "Data masuk",
    sayfa: "Halaman",
    gonderim: "Dikirim ke",
    alanlar: "Kolom",
    eslesiyor: "cocok",
    sayfaninKendisi: "dikirim oleh halaman itu sendiri",
    not: "Agen tidak melihat nilainya. Formulir hanya diisi, tidak dikirim.",
  },
};

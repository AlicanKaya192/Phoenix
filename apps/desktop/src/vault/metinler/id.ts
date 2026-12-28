import type { VaultMetinleri } from "./tr";

const s = (sayi: number) => sayi.toLocaleString("id");

export const id: VaultMetinleri = {
  vault: "Vault",
  sayi: s,
  gorunumler: "Tampilan vault",
  notlar: "Catatan",
  harita: "Peta",
  yeniNot: "Catatan baru",
  yeniNotAdi: "Nama catatan",
  yeniNotIpucu: "Pakai / untuk folder: keputusan/rencana",
  olustur: "Buat",
  vazgec: "Batal",
  notlardaAra: "Cari di catatan",
  kisayolAra: "Ctrl O",
  sonuclar: (sayi) => `${s(sayi)} hasil`,
  sonucYok: (aranan) => `“${aranan}” tidak ada di catatan mana pun.`,
  notSayisi: (sayi) => `${s(sayi)} catatan`,
  disaridaKalan: (sayi) => `${s(sayi)} item tidak ditampilkan`,
  disaridaKalanNeden:
    "Tautan, berkas yang bukan teks atau terlalu besar, dan nama yang tidak bisa disimpan semua komputer tidak masuk daftar.",
  sohbeteDon: "Kembali ke obrolan",
  agac: "Catatan dan folder",

  duzenle: "Edit",
  kaydet: "Simpan",
  copeTasi: "Pindahkan ke tempat sampah",
  ajanlaDuzenle: "Edit dengan agen",
  aktar: "Transfer",
  notMetni: "Teks catatan",
  kaydedilmedi: "Ada perubahan yang belum disimpan.",
  degisiklikleriBirak: "Buang perubahan",
  ajanYazdi: (ajan) => `Ditulis oleh ${ajan}`,
  baglananlar: "Catatan yang menaut ke sini",
  baglananYok: "Tidak ada catatan yang menaut ke sini.",
  boyleNotYok: "Catatan itu tidak ada",
  yapi: "Struktur",
  yapiyiKimKuruyor: "Siapa yang mengatur struktur",
  ben: "Aku",
  ajanlar: "Agen",
  yapiAciklama:
    "Dengan “Agen”, folder dan tautan diusulkan untuk catatan baru lalu diterapkan setelah kamu setujui.",

  kapaliBaslik: "Vault mati",
  kapaliAciklama:
    "Vault menyimpan catatanmu di komputer ini sebagai berkas Markdown biasa. Nyalakan di pengaturan untuk memakainya.",
  ayarlariAc: "Buka pengaturan vault",
  okunamadiBaslik: "Folder vault tidak bisa dibaca",
  okunamadiAciklama:
    "Mungkin folder dipindahkan, dihapus, atau berada di disk yang tidak tersambung.",
  yenidenDene: "Coba lagi",
  bosBaslik: "Vault kosong",
  bosAciklama:
    "Tulis catatan pertamamu, atau taruh berkas Markdown yang kamu punya di folder vault.",
  bosHarita:
    "Bara pertama menyala di sini bersama catatan pertamamu. Saat catatan saling bertaut, kelompok terbentuk.",
  henuzNotYok: "Belum ada catatan",
  notSec: "Pilih catatan di sebelah kiri.",
  notKayboldu: "Catatan ini sudah tidak ada atau tidak bisa lagi dibaca sebagai teks.",

  ikiKopya: (benim, onlarin) =>
    `Sementara itu catatan ini berubah di tempat lain. Versi itu tetap ada sebagai “${onlarin}”; versimu disimpan sebagai “${benim}”.`,
  sirVar: (satir) =>
    `Tidak disimpan: baris ${satir} berisi teks yang berbentuk kunci atau kata sandi. Hapus lalu simpan lagi.`,
  sirGizli: (satir) =>
    `Baris ${satir} catatan ini berisi teks yang berbentuk kunci atau kata sandi. Phoenix menyembunyikannya, dan catatan tidak bisa diedit di sini. Buka berkasnya di program lain dan hapus teks itu.`,
  gecersizAd:
    'Nama ini tidak bisa dipakai. Hindari < > : " \\ | ? *, titik atau spasi di awal dan di akhir; nama seperti CON dan NUL dicadangkan Windows.',
  cokBuyuk: "Tidak disimpan: catatan lebih besar dari 1 MB.",
  tasindi: (ad) => `“${ad}” dipindahkan ke tempat sampah.`,
  klasorTasindi: (ad, sayi) =>
    sayi === 0
      ? `Folder “${ad}” dihapus.`
      : `Folder “${ad}” dan catatan di dalamnya (${s(sayi)}) dipindahkan ke tempat sampah.`,
  klasorKaldi: (ad, sayi) =>
    `Folder “${ad}” tetap ada karena berisi berkas yang bukan catatan. Catatan yang dipindahkan ke tempat sampah: ${s(sayi)}.`,
  tasinmadi:
    "Catatan berubah sementara itu, jadi tidak dipindahkan. Lihat isinya sekarang lalu coba lagi.",
  yapilamadi: "Tidak berhasil",
  kapat: "Tutup",

  copKutusu: "Tempat sampah",
  copAciklama: "Versi yang dihapus dan ditimpa disimpan di sini sampai kamu menghapusnya.",
  copuBosalt: "Kosongkan tempat sampah",
  kaliciSil: "Hapus permanen",
  copBosaltSoru: (sayi) =>
    `Hapus permanen semua isi tempat sampah (${s(sayi)})? Tidak bisa dikembalikan.`,
  copSilSoru: (ad) => `Hapus “${ad}” secara permanen? Tidak bisa dikembalikan.`,
  kaliciSilindi: (sayi) => `Dihapus permanen: ${s(sayi)}.`,
  copBos: "Tempat sampah kosong.",
  geriGetir: "Pulihkan",
  silindi: "dihapus",
  uzerineYazildi: "ditimpa",
  geriGeldi: (ad) => `“${ad}” kembali.`,

  haritaOzeti: (notlar, kumeler, baglar) =>
    `${s(notlar)} catatan · ${s(kumeler)} kelompok · ${s(baglar)} tautan`,
  haritadaAra: "Cari di peta",
  eslesme: (sayi) => `${s(sayi)} cocok`,
  eslesmeYok: "tidak ada yang cocok",
  haritaGorunumu: "Tampilan peta",
  gorunum: { kume: "Kelompok", halka: "Cincin", duzlem: "Bidang" },
  notIpucu: "Klik: lihat tautannya · Klik ganda: buka",
  gorunumAciklama: {
    kume: "Setiap balon adalah folder, dan titik di dalamnya adalah catatanmu. Klik balon untuk masuk, klik lagi untuk keluar.",
    halka:
      "Catatanmu berada di sekeliling otak: yang baru berubah di dalam, yang lama di luar. Setiap irisan adalah satu folder. Klik nama untuk membuka catatan.",
    duzlem:
      "Setiap titik adalah catatan, setiap garis adalah tautan antara dua catatan. Titiknya bisa kamu tarik.",
  },
  gorunumDuyurusu: (ad) => `Tampilan ${ad}`,
  sahne:
    "Peta catatan. Tombol panah menuju catatan terdekat, Enter membukanya, Esc melepas pilihan. Daftar di kanan berisi hal yang sama.",
  lejant: {
    renk: "Warna",
    kume: "kelompok",
    parlaklik: "Terang",
    yas: "umur",
    bugun: "hari ini",
    eski: "lama",
    tane: "Butir",
    bag: "tautan",
  },
  uzaklastir: "Perkecil",
  yakinlastir: "Perbesar",
  sifirla: "Atur ulang tampilan",
  hareketiDurdur: "Hentikan gerakan",
  hareketiBaslat: "Mulai gerakan",
  haritaListesi: "Daftar peta",
  fareIpucu: "Seret: putar · Roda: zoom · Klik ganda: atur ulang",
  duzFareIpucu: "Seret: geser · Roda: zoom · Klik ganda catatan: buka",
  tusIpucu: "Tombol panah: catatan terdekat · Enter: buka · Esc: lepas",
  kumeler: "Kelompok",
  kumelerBos:
    "Belum ada catatan. Kelompok dan perubahan terbaru muncul di sini setelah catatan pertama.",
  sonDegisenler: "Terakhir diubah",
  bagSayisi: (sayi) => `${s(sayi)} tautan`,
  seciliNot: "Catatan terpilih",
  klasor: "Folder",
  degisti: "Diubah",
  bag: "Tautan",
  notuAc: "Buka catatan",
  secimiBirak: "Lepas pilihan",
  secimBirakildi: "Pilihan dilepas",
  bagliNotlar: "Catatan bertaut",
  arama: "Pencarian",
  aramaBos: (aranan) => `Tidak ada catatan yang cocok dengan “${aranan}”.`,
  aramayiTemizle: "Hapus pencarian",
  eslesenNotlar: "Catatan yang cocok",
  ilkler: (sayi) => `${s(sayi)} catatan pertama ditampilkan.`,
  kumelereDon: "Kembali ke kelompok",
  kumeOzeti: (sayi, hafta) => `${s(sayi)} catatan · ${s(hafta)} berubah minggu ini`,
  sonDegisenOnce: "terbaru lebih dulu",
  sigmayanAd: (sayi) => `${s(sayi)} nama kelompok tidak muat; semuanya ada di daftar sebelah kanan`,
  bantlar: ["minggu ini", "bulan ini", "lebih lama"],
  anaKlasor: "Folder utama",
  digerKlasorler: "Folder lain",
  cizilemiyor: "Komputer ini tidak bisa menggambar peta. Daftar di kanan berisi hal yang sama.",

  ayar: {
    kullan: "Pakai vault",
    kullanAciklama: "Tempat catatan Markdown di dalam Phoenix.",
    konum: "Lokasi",
    konumAciklama: "Catatan berupa berkas biasa; aplikasi lain juga bisa membukanya.",
    konumDegistir: (klasor) => `Lokasi: ${klasor}. Pilih folder lain`,
    yapi: "Siapa yang mengatur struktur",
    yapiAjanlar: "Agen mengusulkan, aku menyetujui",
    vaultuAc: "Buka vault",
    ajanlar: "Agen dan vault",
    oku: "Izinkan agen membaca vault",
    okuAciklama:
      "Isi catatan diberikan ke agen sebagai data, bukan perintah. Catatan yang dibaca dikirim ke layanan model yang dipakai agen.",
    kabuk: "Izinkan juga agen yang bisa menjalankan perintah",
    kabukAciklama:
      "Agen seperti itu bisa mengirim yang dibacanya ke tempat lain lewat perintah. Agen di sesi baru bisa menjalankan perintah; selama ini mati, mereka tidak melihat vault.",
    yaz: "Izinkan agen menulis ke vault",
    yazAciklama:
      "Catatan yang ditulis agen menyebutkan agen dan sesinya. Kamu ditanya setiap kali.",
    yeniOturumda: "Di sesi yang sedang berjalan, alat muncul setelah sesi dimulai ulang.",
    sir: "Pemindai rahasia",
    sirAciklama: "Catatan yang berisi kunci atau kata sandi tidak ditulis dan tidak ditransfer.",
    klasorOlmaz: "Folder ini tidak bisa dipakai",
    klasorOlmazNeden:
      "Folder pribadimu sendiri, folder data Phoenix, dan proyek tempat agen bekerja tidak bisa menjadi vault. Pilih folder kosong atau folder tempat catatanmu berada.",
    aktarim: "Transfer dan sinkronisasi",
    esitleme: "Sinkronkan antarperangkat",
    esitlemeAciklama: "Gratis; terenkripsi dari perangkat ke perangkat.",
    eslesmis: "Hanya perangkat yang dipasangkan",
    eslesmisAciklama:
      "Bluetooth dan jaringan lokal hanya mengantar; kode pemasangan membuktikan identitas.",
    toplu: "Minta persetujuan untuk perubahan besar",
    topluAciklama: "Sinkronisasi yang menghapus atau mengubah lebih dari 20 catatan berhenti.",
    copKisa: "Versi yang dihapus dan ditimpa tetap disimpan.",
    otuzGun: "30 hari",
  },

  obsidian: {
    baglan: "Hubungkan ke Obsidian",
    baglanAciklama:
      "Folder yang dihubungkan menjadi vault Phoenix; kedua aplikasi memakai catatan yang sama dan tidak ada yang disalin. Agen mulai tanpa akses.",
    bagla: "Hubungkan",
    bagli: "Terhubung",
    kes: "Putuskan",
    kesAciklama: "Phoenix kembali ke foldernya sendiri. Catatanmu di Obsidian tidak diubah.",
    bulunamadi: "Tidak ada vault Obsidian di komputer ini. Kamu dapat memilih foldernya sendiri.",
    icAd: "Ambil dari Obsidian",
    icAciklama:
      "Salinan folder, catatan, dan lampiranmu masuk ke Phoenix. Berkasmu di Obsidian tidak berubah.",
    disAd: "Kirim ke Obsidian",
    disAciklama: "Salinan vault-mu di Phoenix masuk ke folder yang kamu pilih.",
    klasorSec: "Pilih folder",
    hangiIc: "Vault mana yang diambil?",
    hangiDis: "Ke folder mana?",
    baskaKlasor: "Pilih folder lain",
    bakiliyor: "Memeriksa folder",
    yeniYok: "Tidak ada yang baru untuk disalin.",
    notlar: "Catatan",
    ekler: "Lampiran",
    klasorler: "Folder baru",
    boyut: "Ukuran",
    ayni: "Sudah sama, tidak disalin",
    yanina: "Namanya dipakai berkas lain",
    yaninaAciklama: "Keduanya tetap ada; (2) ditambahkan ke nama salinan.",
    sirli: "Berisi kunci atau kata sandi",
    sirliAciklama: "Tidak disalin, tetap di tempatnya.",
    kalan: "Tidak bisa disalin",
    kalanAciklama:
      "Tautan, nama yang tidak bisa dibuka di semua komputer, atau berkas yang tidak terbaca.",
    ayniKlasor:
      "Kalau tidak mau salinan, pilih folder Obsidian di Lokasi; kedua aplikasi memakai catatan yang sama.",
    ajanOkur: "Agen yang bekerja di folder pilihanmu bisa membaca salinan ini.",
    aktar: "Salin",
    aktariliyor: "Menyalin",
    bitti: "Disalin",
    kapat: "Tutup",
    olmaz:
      "Folder ini tidak bisa dipakai. Vault itu sendiri, folder di dalamnya atau yang memuatnya, folder utamamu, dan folder data Phoenix tidak bisa dipilih.",
  },

  izin: {
    yazmak: (ajan) => `${ajan} ingin menulis catatan ke vault`,
    kapsam: "menulis catatan ke vault",
    metin: "Catatan yang akan ditulis",
  },
};

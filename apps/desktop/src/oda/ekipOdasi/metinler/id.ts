import type { EkipOdasiMetinleri } from "./tr";

export const id: EkipOdasiMetinleri = {
  bolumler: "Tampilan tim",
  grafik: "Peta",
  oda: "Ruang",
  projeYok: "Pilih folder proyek dulu untuk melihat ruangnya.",
  okunuyor: "Membaca ruang…",
  okunamadi: "Ruang tidak dapat dibaca.",
  yenidenDene: "Coba lagi",
  kapali: {
    baslik: (proje) => `${proje}: ruang ditutup`,
    ne: "Di ruang ini kamu dan agen yang mengerjakan proyek ini saling menulis dan menyimpan catatan bersama.",
    uyari:
      "Pesan dikirim ke agen lain, jadi juga ke penyedianya. Agen dapat memulai giliran untuk satu sama lain, sehingga kuota lebih cepat habis.",
    sinir: (tur) =>
      `Kamu ditanya saat satu agen pertama kali memberi pekerjaan ke agen lain. Tidak ada yang bisa memakai izin agen lain, dan setelah ${tur} giliran semuanya menunggumu.`,
    ac: "Buka ruang",
  },
  odayiKapat: "Tutup ruang",
  zincir: (tur, enCok) => `rantai ${tur} / ${enCok}`,
  zincirNedir: (enCok) =>
    `Giliran yang dimulai agen untuk satu sama lain sejak kamu terakhir menulis di ruang. Pada ${enCok} mereka berhenti.`,
  zincirDoldu:
    "Agen tidak dapat memulai giliran lagi untuk satu sama lain. Tulis di ruang agar mereka lanjut.",
  liderModu: "Mode pemimpin",
  katilan: (sayi) => `${sayi} agen · kamu`,
  veriNotu: "pesan agen diteruskan sebagai data",
  mesajYok: "Belum ada pesan di ruang.",
  sen: "Kamu",
  lider: "pemimpin",
  gorev: "tugas",
  mesaj: "pesan",
  yanitGerekmez: "tidak perlu balasan",
  turBaslamadi: "tidak memulai giliran",
  yolda: "menunggu giliran",
  ulasmadi: "tidak sampai ke agen",
  yaz: "Tulis ke ruang; pakai @ untuk menyapa satu agen",
  gonder: "Kirim",
  yanitGerekmiyor: "Tidak perlu balasan",
  uyeler: "Agen di ruang",
  odayaYaz: (ad) => `Tulis ke ruang, bukan ke ${ad}`,
  alan: {
    kimse: "Pesan tampil di ruang dan tidak memulai giliran.",
    biri: (ad) => `${ad} mendapat satu giliran dengan pesan ini.`,
    lider: (ad) => `Pemimpin, ${ad}, mendapat satu giliran dengan pesan ini.`,
    hepsi: (sayi) => `Masing-masing dari ${sayi} agen di ruang mendapat satu giliran.`,
    bos: "Tidak ada agen yang berjalan di ruang sekarang; pesan tetap di sana.",
  },
  ret: {
    closed: "Ruang ditutup, jadi tidak ada yang ditulis.",
    empty: "Tidak ada yang bisa ditulis.",
    too_long: "Terlalu panjang, jadi tidak ditulis. Persingkat lalu coba lagi.",
    secret: "Tidak ditulis: ada yang mirip kunci atau kata sandi di dalamnya.",
    gone: "Tidak ditulis: agen itu sudah tidak berjalan.",
    too_many_notes: "Ruang tidak bisa menyimpan catatan lagi. Hapus beberapa dulu.",
  },
  ulasilamadi: "Phoenix tidak menjawab. Tulisanmu masih ada; coba lagi.",
  liderKarti: {
    baslik: "Pemimpin",
    butce: (enCok) => `rantai juga berhenti di ${enCok} dalam mode pemimpin`,
    senSectin: "pilihanmu",
    yok: "Tanpa pemimpin",
    yokAciklama: "Setiap agen membalas kamu dan agen yang menulis kepadanya.",
    calismiyor: "Pemimpin sedang tidak berjalan",
    calismiyorAciklama: "Ia memimpin lagi saat obrolannya dilanjutkan; atau pilih yang lain.",
    yalnizSen: "Hanya kamu yang memilih pemimpin; agen tidak bisa mengubahnya.",
    kapaliGelir: "Mode pemimpin awalnya mati.",
  },
  liderPenceresi: {
    baslik: "Nyalakan mode pemimpin",
    aciklama:
      "Agen yang kamu pilih membagi pekerjaan dan menentukan urutan. Agen lebih sering saling menulis, jadi kuota lebih cepat habis.",
    secim: "Pemimpin · hanya kamu yang memilih",
    yetki:
      "Pemimpin membuat tiap agen bekerja paling banyak dengan izin miliknya sendiri; ia tidak bisa memberi izin.",
    ac: "Nyalakan",
    ajanYok: "Mulai satu agen di proyek ini dulu untuk memilih pemimpin.",
  },
  notlar: {
    baslik: "Memori ruang",
    sayi: (sayi) => `${sayi} catatan`,
    bos: "Belum ada catatan.",
    yeni: "Catatan singkat yang perlu diketahui semua",
    ekle: "Tambah catatan",
    aciklama:
      "Setiap catatan menunjukkan penulisnya dan bisa dihapus. Agen menerima catatan sebagai data.",
    sil: (metin) => `Hapus catatan: ${metin}`,
    silinsinMi: "Hapus selamanya?",
    evet: "Hapus",
    vazgec: "Batal",
  },
  sohbette: {
    odadan: "Dari ruang",
    sinirli: (ad) => `Di giliran ini izinnya paling banyak sama dengan ${ad}`,
  },
  izin: {
    baslik: (ajan, kime) => `${ajan} ingin memberi ${kime} pekerjaan dari ruang`,
    metin: "Pesan yang akan dikirim",
    ilk: (kime) =>
      `Pesan pertama di antara keduanya. Jika kamu setuju, ${kime} mendapat satu giliran dan pesan berikutnya tidak ditanyakan.`,
  },
  denetim: (sayi) =>
    sayi === 0 ? "Tidak ada ruang yang terbuka" : `Ruang terbuka di ${sayi} proyek`,
  arac: {
    yazdi: (kime) => `menulis di ruang → ${kime}`,
    okudu: "membaca ruang",
    not: "meninggalkan catatan di ruang",
    sordu: "meminta keputusan",
  },
  tirmanis: {
    ad: "bertahap",
    soruldu: (ad, saat) => `${ad} sudah ditanya · ${saat}`,
    birakti: "menyerahkannya kepadamu",
    simdi: "Kamu ditanya · sekarang",
    yetkisiz: "Jawabanmu hanya sebuah keputusan; tidak memberi izin baru kepada agen mana pun.",
  },
};

import type { BirlestirmeMetinleri } from "./tr";

export const id: BirlestirmeMetinleri = {
  bolum: "Bagian tab File",
  degisiklikler: "Perubahan",
  baslik: "Antrean penggabungan",
  alt: "mencoba branch bersama-sama",

  hazirDal: (n) => `${n} branch siap digabung`,
  kuyruktaDal: (n) => `${n} branch dalam antrean`,
  kuyrukKapali: "antrean mati",
  test: "tes:",
  bulunanaKadar: (hedef) => `${hedef} tidak berubah sampai branch bermasalah ditemukan`,
  onayindaDegisir: (hedef) => `${hedef} hanya berubah dengan persetujuan Anda`,
  onayBekliyor: (hedef) => `${hedef} menunggu persetujuan Anda`,

  acik: "Aktif",
  kapali: "Mati",
  politika: "Kebijakan mematikan antrean penggabungan.",
  seninKomutun: "perintah yang Anda tulis",
  enCok: (dakika) => `paling lama ${dakika} mnt`,
  degistir: "Ubah",
  dene: "Coba",
  durdur: "Hentikan",
  durduruluyor: "Menghentikan…",

  dal: "Branch",
  ajan: "Agen",
  deneme: "Percobaan",
  durum: "Status",
  durumlar: {
    ready: "siap",
    waiting: "menunggu",
    trying: "sedang dicoba",
    passed: "lulus",
    culprit: "penyebab kegagalan",
    conflicted: "konflik",
    not_together: "gagal bersama",
    nothing: "tidak ada yang baru",
    missing: "branch tidak ditemukan",
  },
  kuyrugaKoy: "Masukkan antrean",
  kuyrugaKoyDal: (dal) => `Masukkan ke antrean: ${dal}`,
  cikar: "Keluarkan",
  cikarDal: (dal) => `Keluarkan dari antrean: ${dal}`,
  hedefleCakisan: (hedef) => `File yang konflik dengan ${hedef}:`,
  oncekilerleCakisan: "File yang konflik dengan branch sebelumnya dalam antrean:",
  ortakGecmisYok: (hedef) =>
    `Branch ini tidak punya riwayat bersama dengan ${hedef}; tidak dapat digabung.`,
  cakismaNotu: "Konflik tidak pernah diselesaikan dengan sendirinya.",
  dalYok: "Tidak ada branch lain dengan commit yang belum ada di branch utama.",
  dahaVar: (n) => `dan ${n} lagi`,
  kapaliNotu: "Selama antrean mati, branch digabung secara manual.",
  bosNotu: "Antrean kosong. Masukkan branch yang ingin Anda coba.",

  agac: (no) => `Percobaan ${no} · kelompok yang gagal dibagi dua`,
  dalSayisi: (n) => `${n} branch`,
  tekBasina: (hedef) => `${hedef} saja`,
  sonDeneme: "percobaan terakhir",
  sonuclar: {
    running: "berjalan",
    passed: "lulus",
    failed: "gagal",
    timed_out: "waktu habis",
    stopped: "dihentikan",
    interrupted: "terputus",
    not_started: "tidak dapat dijalankan",
  },
  bulgular: {
    split: "dibagi dua",
    culprit: "branch bermasalah",
    not_together: "gagal bersama",
  },
  sure: (saniye) => `${saniye} dtk`,

  cikti: (ad) => `Keluaran tes · ${ad}`,
  ciktiYok: "Perintah tidak menulis apa pun.",
  ciktiKesik: "Hanya bagian akhir keluaran yang ditampilkan.",
  bolundu: (ad) => `Belum diketahui branch mana yang merusaknya; ${ad} dibagi dua.`,
  suclu: (dal) => `${dal} juga gagal sendirian; sudah dikeluarkan dari antrean.`,
  birlikte:
    "Branch lulus satu per satu, tetapi gagal bersama. Tidak ada satu branch yang disalahkan; keluarkan salah satunya lalu coba lagi.",

  anaDal: "Branch utama",
  degismedi: "tidak berubah",
  araniyor: "tidak berubah · mencari branch bermasalah",
  onayBekleniyor: "menunggu persetujuan",
  birlesti: "sudah digabung",
  sonBirlestirme: (an) => `penggabungan terakhir: ${an}`,
  oncekiCommit: (commit) => `Commit sebelumnya: ${commit}`,
  anaDalNotu:
    "Setiap penggabungan yang menulis ke branch utama memerlukan persetujuan Anda. Perintah tes Anda yang menentukan.",
  incele: "Tinjau dan gabungkan",
  bitisler: {
    nothing_left: "Tidak ada lagi branch yang dapat digabung.",
    target_fails:
      "Perintah juga gagal tanpa branch, jadi tidak ada branch yang disalahkan. Perbaiki perintah atau branch utama dulu.",
    stopped: "Percobaan dihentikan.",
    interrupted:
      "Percobaan terputus karena Phoenix ditutup. Percobaan tidak berlanjut sendiri; coba lagi.",
    broken: "Percobaan tidak dapat dilakukan: git atau perintah tidak dapat dijalankan.",
  },
  eskidi:
    "Branch utama atau salah satu branch sudah maju; percobaan ini tidak lagi dapat disetujui. Coba lagi.",
  kalanKlasorler:
    "Folder percobaan yang tidak dihapus. Di dalamnya ada sesuatu yang tidak tersimpan di tempat lain:",

  okunuyor: "Membaca antrean…",
  okunamadi: "Antrean tidak dapat dibaca. Phoenix mencoba lagi dalam beberapa detik.",
  projeYok: "Pilih folder proyek dulu untuk memakai antrean penggabungan.",
  depoDegil:
    "Folder ini bukan repositori git yang memiliki commit. Antrean penggabungan tidak berfungsi di sini.",

  kur: {
    ac: "Aktifkan antrean penggabungan",
    ayarla: "Atur antrean penggabungan",
    aciklama:
      "Antrean menggabungkan branch yang menunggu di folder terpisah milik Phoenix dan menjalankan perintah tes di sana. Persetujuan Anda diminta lagi sebelum menulis ke branch utama.",
    uyari: "Perintah ini menjalankan kode yang ditulis agen di komputer ini dengan hak akses Anda.",
    komut: "Perintah tes",
    komutNotu:
      "Anda yang menulis perintahnya; antrean tidak mengubah atau menebaknya. Setiap percobaan dimulai di folder bersih: jika perlu memasang sesuatu, tambahkan ke perintah.",
    sure: "Lama maksimum, dalam menit",
    anaDal: "Branch utama",
    bunuKullan: (dal) => `Pakai ini saja: ${dal}`,
    dalsiz: "Tidak ada branch yang terbuka di folder proyek. Buka branch utama Anda dulu.",
    onay: "Aktifkan",
    kaydet: "Simpan",
  },
  onay: {
    baslik: "Gabungkan ke branch utama?",
    ozet: (hedef, n) => `${hedef} ← ${n} branch`,
    gecti: (komut) => `${komut} lulus`,
    simdiki: (hedef, commit) => `${hedef} sekarang di commit ${commit}.`,
    cikarildi: (dal) => `${dal} tidak ikut.`,
    onaylamazsan: (hedef) =>
      `Tanpa persetujuan Anda, ${hedef} tidak berubah. Tidak ada branch yang dihapus.`,
    birlestir: "Gabungkan",
    birlestiriliyor: "Menggabungkan…",
  },
  iptal: "Batal",
  kapat: "Tutup",

  redler: {
    locked_by_policy: "File kebijakan komputer ini tidak mengizinkan antrean penggabungan.",
    not_a_repository: "Folder ini bukan repositori git.",
    off: "Antrean penggabungan mati.",
    invalid_command:
      "Perintah harus satu baris, paling banyak 1.000 karakter, tidak kosong, dan tanpa karakter yang tak terlihat.",
    invalid_limit: "Waktunya harus antara 1 dan 240 menit.",
    unknown_branch: "Branch ini sudah tidak ada atau tidak dapat dimasukkan ke antrean.",
    empty: "Antrean kosong.",
    full: "Antrean penuh; paling banyak 20 branch.",
    running: "Ini tidak dapat dilakukan selama percobaan. Hentikan dulu.",
    not_what_was_seen:
      "Yang Anda lihat sudah berubah; tidak ada yang dilakukan. Periksa sekali lagi.",
    moved:
      "Branch utama atau salah satu branch sudah maju; persetujuan tidak berlaku lagi. Coba lagi.",
    unfinished:
      "Ada merge atau rebase yang belum selesai di folder proyek. Selesaikan atau batalkan dulu.",
    agent_working:
      "Sebuah agen sedang bekerja di folder proyek. Coba lagi setelah gilirannya selesai.",
  },
  kaydedilmemis: (n) =>
    `Tidak digabung: ada ${n} file yang belum disimpan di folder proyek. Commit atau pindahkan dulu:`,
  baskaYerde: (yol) => `Tidak digabung: branch utama terbuka di folder lain: ${yol}`,
  yapilamadi: (neden) => `Tidak dapat dilakukan: ${neden}`,

  denetim: (n) =>
    n === 0 ? "Antrean penggabungan mati" : `Antrean penggabungan aktif di ${n} proyek`,
};

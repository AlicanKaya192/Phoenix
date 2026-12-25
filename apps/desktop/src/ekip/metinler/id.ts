import type { EkipMetinleri } from "./tr";

export const id: EkipMetinleri = {
  model: "AI dan model",
  modelAciklama:
    "Obrolan baru dengan agen ini dimulai dengan model ini; Anda dapat mengubahnya di obrolan.",
  modelYok: "Tanpa pilihan, model yang terakhir dipakai akan digunakan.",
  modelsiz: "Hapus pilihan",
  bolumler: "Agen dan peran",
  ajanlar: "Agen",
  roller: "Peran",
  yeniAjan: "Agen baru",
  yeniRol: "Peran baru",
  yeniAjanAdi: "Agen baru",
  yeniRolAdi: "Peran baru",
  ajanSayisi: (n) => `${n} agen`,
  rolSayisi: (n) => `${n} peran`,
  kuralSayisi: (n) => `${n} aturan`,
  yetkiSayisi: (n) => `${n} izin`,
  rolsuz: "Tanpa peran",
  rolBulunamadi: "peran tidak ditemukan",
  kimsede: "tidak dipakai agen mana pun",
  ajanIpucu:
    "Agen tidak bergantung pada model: model apa pun yang berjalan, nama, peran, dan aturan ini tetap berlaku. Agen tidak dapat mengubah definisi atau izinnya sendiri.",
  rolIpucu:
    "Peran memberi batas atas pada izin agen dan satu baris instruksi. Peran hanya mengurangi, tidak pernah menambah.",
  ajanYok: "Belum ada agen",
  ajanYokAciklama:
    "Tambahkan agen lalu tentukan nama, aturan, dan apa yang boleh dilakukannya. Agen baru hanya membaca berkas.",
  rolYok: "Belum ada peran",
  rolYokAciklama:
    "Tambahkan peran sendiri atau mulai dari yang siap pakai. Peran siap pakai tidak diberikan ke agen mana pun dengan sendirinya.",
  ekle: "Tambah",
  cogalt: "Duplikat",
  sil: "Hapus",
  degistir: "Ubah",
  ajanAdi: "Nama agen",
  rolAdi: "Nama peran",
  tanitim: "Perkenalan",
  tanitimAciklama: "satu kalimat yang dipakai agen untuk memperkenalkan diri",
  rol: "Peran",
  rolKayip:
    "Peran agen ini sudah tidak ada. Sampai Anda memberinya peran lain atau mencabut perannya, agen ini tidak dapat memakai alat apa pun.",
  kurallar: "Aturan (saran) · khusus agen ini, model mungkin tidak mematuhinya",
  kuralYok: "Tidak ada aturan khusus agen ini.",
  yetkiler: "Izin (ditegakkan) · Phoenix menegakkannya, agen tidak dapat mengubahnya",
  yetki: {
    read_files: "Membaca berkas",
    write_files: "Menulis berkas",
    run_commands: "Perintah shell",
    use_web: "Web",
  },
  rolDaraltti: "dibatasi peran",
  ajandaKapali: "mati pada agen; peran tidak dapat membukanya",
  programlar: "Dimulai dengan",
  baslar: "dimulai",
  baslatilmaz: "tidak dimulai",
  codexNeden:
    "Codex tidak bertanya kepada Phoenix saat membaca berkas, menjalankan perintah yang hanya membaca, atau mencari di web. Jika salah satu izin ini mati, batasnya tidak dapat ditegakkan, jadi agen ini tidak dimulai dengan Codex.",
  rolAlanlar: "Agen dengan peran ini",
  talimat: "Instruksi",
  talimatAciklama: "satu baris untuk agen dengan peran ini",
  sinir: "Batas atas izin",
  hangiAjan: "Agen dalam tabel",
  yetkiSutunu: "Izin",
  ajanSutunu: "Izin agen",
  ajaninYetkisi: (ad) => `Izin agen (${ad})`,
  rolSiniri: "Batas peran",
  gecerli: "Berlaku",
  acik: "aktif",
  kapali: "mati",
  kimeSorar: "Bertanya kepada siapa saat buntu",
  kimeSorarAciklama:
    "Jika agen dengan peran itu ada di ruang, ia ditanya lebih dulu; tanpa jawaban, kamu yang ditanya. Ia hanya bertanya dan tidak mendapat izin.",
  sana: "Kamu",
  sinirAciklama:
    "Yang berlaku adalah yang diizinkan agen dan peran sekaligus. Peran tidak membuka yang mati pada agen.",
  yetkiDegismez: "Izin agen mana pun tidak berubah.",
  yetkiAcilir: "Peran tidak lagi menahan izin ini, jadi izin berikut terbuka:",
  rolDegisir: (ad) => `Ubah peran menjadi "${ad}"?`,
  rolAlinir: "Biarkan agen tanpa peran?",
  rolSilBasligi: (ad) => `Hapus peran "${ad}"?`,
  ajanSilBasligi: (ad) => `Hapus "${ad}"?`,
  ajanSilAciklama:
    "Sesi yang dibuka dengan agen ini tetap ada di daftar, tetapi tidak dapat lagi memakai alat apa pun.",
  kurallariDaSilinir: (n) => `${n} aturan khususnya juga dihapus.`,
  kimOlarak: "Bekerja sebagai",
  ajansiz: "Tanpa agen",
  programlaOlmaz: (program) => `tidak dimulai dengan ${program}`,
  ipucuOlmaz: (ad, program) =>
    `${ad} tidak dimulai dengan ${program}; pilih program atau agen lain`,
  karakter: "Karakter",
  karakterYok: "Tanpa karakter",
  karakterler: {
    damla: "Tetes penasaran",
    bulut: "Awan mengantuk",
    kaktus: "Kaktus kaget",
    kup: "Kubus tonggos",
    kabak: "Labu berkumis",
    mantar: "Jamur berkacamata",
    ahtapot: "Gurita bertopi",
    limon: "Lemon cemberut",
    tas: "Batu nyengir",
    yumurta: "Telur melamun",
    kurbaga: "Katak bermusik",
    alev: "Api jail",
  },
  hazirRoller: {
    planlayici: {
      name: "Perencana",
      instruction:
        "Pecah pekerjaan menjadi langkah kecil dan tulis rencananya; jangan ubah berkas sendiri.",
    },
    uygulayici: {
      name: "Pelaksana",
      instruction:
        "Kerjakan langkah yang diberikan, jalankan tesnya, dan tulis singkat apa yang dilakukan.",
    },
    inceleyici: {
      name: "Peninjau",
      instruction:
        "Baca diff dan sebutkan tiap masalah beserta barisnya; jangan ubah kode sendiri.",
    },
    belgeci: {
      name: "Dokumentator",
      instruction:
        "Catat yang sudah dikerjakan di dokumentasi dan catatan rilis; jangan menulis kode.",
    },
  },
};

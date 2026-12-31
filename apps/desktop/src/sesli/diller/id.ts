import { type DilSozleri, icinde, pesPese, tam } from "./dilSozleri";

export const id: DilSozleri = {
  karsiliklar: {
    buyur: ["Aku mendengarkan.", "Ya, aku mendengarkan.", "Aku di sini, katakan saja.", "Silakan."],
    cekilir: ["Baik, sampai nanti.", "Aku di sini kalau kamu butuh."],
    durdu: "Sudah kuhentikan.",
    izin: {
      komut: "Aku perlu menjalankan sebuah perintah.",
      dosya: "Aku perlu mengubah sebuah berkas.",
      program: "Aku perlu melakukan sesuatu di program yang terbuka.",
      baska: "Aku butuh izinmu untuk ini.",
    },
    riskli: "Ini mungkin berisiko.",
    kabulMu: "Apakah kamu mengizinkannya?",
    basayimMi: (oge) => `“${oge}”, kutekan?`,
    elinle: "Ini mungkin tidak bisa dibatalkan, jadi setujui sendiri dengan tangan.",
    anlamadim: "Ya atau tidak?",
    sormam: "Baik, mulai sekarang aku tidak bertanya lagi.",
    sorarim: "Baik, aku akan bertanya lagi.",
    aciyorum: "Kubuka.",
    devam: (baslik) => `Baik, kita lanjutkan “${baslik}”.`,
    yeniSohbet: "Obrolan baru, aku mendengarkan.",
    sohbetYok: "Aku tidak menemukan obrolan itu.",
    sesDuzeyi: (yuzde) => `Volume ${yuzde} persen.`,
    parlaklik: (yuzde) => `Kecerahan ${yuzde} persen.`,
    pil: (yuzde, sarjda) => `Baterai ${yuzde} persen${sarjda ? ", sedang diisi" : ""}.`,
    calanYok: "Tidak ada yang sedang diputar.",
    hangiSehir: "Untuk kota mana?",
    neZaman: "Kapan aku harus mengingatkanmu?",
    bilgisayarAcayimMi:
      "Untuk itu aku perlu memakai komputermu, tetapi setelannya mati. Kunyalakan, atau kukerjakan di latar belakang?",
    bilgisayarAcildi: "Pemakaian komputer sudah kunyalakan, kukerjakan sekarang.",
    arkadaYapiyorum: "Baik, kukerjakan di latar belakang.",
    arkadaOlmaz: "Aku tidak bisa melakukannya tanpa program-programmu.",
    vazgecildi: "Baik, tidak jadi.",
    bilgisayarAcilmadi: "Aku tidak bisa menyalakannya. Tolong lihat di pengaturan.",
    tarayicida: (ad) => `Baik, situs akan kubuka dengan ${ad}.`,
    suAnki: (ad, caba) => `Sekarang ${ad}${caba ? `, tingkat upaya ${caba}` : ""}.`,
    modelOldu: (ad, caba) => `Baik, sekarang ${ad}${caba ? `, tingkat upaya ${caba}` : ""}.`,
    modelYok: "Aku tidak menemukan model itu.",
    modelOlmadi: "Aku tidak bisa mengganti modelnya.",
    modelCalisiyor: "Bisa kuganti setelah pekerjaan ini selesai. Kalau mau, katakan berhenti dulu.",
    oYapacak: (ad) => `Baik, ${ad} yang mengerjakannya.`,
    mikrofonKapandi: "Mikrofon mati. Tombol di pulau menyalakannya lagi.",
    hatirlatmaz: (varMiydi) =>
      varMiydi ? "Pengingatnya sudah dibatalkan." : "Tidak ada pengingat yang dipasang.",
  },
  hep: ["Baik.", "Tentu.", "Segera kukerjakan.", "Oke."],
  saat: (saat) => `Sekarang pukul ${saat}.`,
  tarih: (tarih) => `Hari ini ${tarih}.`,
  yaninda: /phoenix|tolong|terima kasih|makasih|sekarang|dong|ya|oke|ok|baik|hei|hai/,
  evet: pesPese(
    "ya|iya|yap|betul|benar|boleh|setuju|izinkan|aku izinkan|saya izinkan|silakan|lanjut(?:kan)?|lakukan(?: saja)?|kerjakan|tentu(?: saja)?|pasti|oke|ok|baik|yes",
    "ya (?:boleh|silakan|lakukan|lanjutkan|izinkan)",
  ),
  hayir: pesPese(
    "tidak|enggak|nggak|gak|ga|bukan|jangan|tidak (?:usah|boleh|jadi|perlu)|jangan (?:lakukan|dulu)|tolak|aku tolak|tunggu|berhenti|stop|batal(?:kan)?|no",
  ),
  hepsineEvet: tam(
    "jangan (?:tanya|bertanya) lagi|izinkan semua(?:nya)?|setujui semua(?:nya)?|kerjakan semua(?:nya)? tanpa bertanya",
  ),
  yineSor: tam("tanya(?:kan)?(?: aku| saya)? (?:lagi|dulu)"),
  dur: tam(
    "berhenti|stop|hentikan(?: itu)?|batal(?:kan)?(?: itu)?|cukup|sudah|jangan(?: lakukan)?|setop",
  ),
  sus: tam(
    "diam|sudah cukup|cukup|aku (?:mengerti|tahu|paham)|mengerti|paham|lewati|tidak usah dibacakan|berhenti bicara",
  ),
  cekil: tam(
    "pergi|pergilah|mundur|sembunyi|tutup dirimu|menghilang|tidur|tidurlah|tinggalkan aku",
    "sampai (?:jumpa|nanti|besok)|selamat (?:tinggal|malam)|dadah|itu saja|jangan dengarkan(?: aku| saya)?",
  ),
  sonSoz: tam(
    "tidak|tidak ada|tidak (?:usah|perlu)|terima kasih|makasih|itu saja|sudah|cukup|enggak",
  ),
  vazgec: tam("lupakan(?: saja)?|batal(?:kan)?|tidak jadi|enggak jadi|nggak jadi|biarkan saja"),
  mikrofonKapat: tam("matikan (?:mikrofon|mik|mic)(?:nya)?"),
  soru: icinde(
    "apa|apakah|siapa|bagaimana|gimana|mengapa|kenapa|di mana|dimana|ke mana|kapan|berapa|yang mana|cari(?:kan)?|temukan|baca(?:kan)?|tunjukkan|jelaskan|bandingkan|periksa|ceritakan",
  ),
  istek: icinde(
    "buka(?:kan)?|tutup|tulis(?:kan)?|gambar(?:kan)?|buat(?:kan)?|tambah(?:kan)?|hapus|ubah|ganti|perbaiki|jalankan|mulai|simpan|kirim(?:kan)?|unduh|pasang|salin|pindahkan|terjemahkan|hitung|putar|siapkan|atur",
  ),
  emirler: [
    [
      "saat",
      tam("(?:sekarang )?jam berapa(?: sekarang| ini)?|(?:sekarang )?pukul berapa(?: sekarang)?"),
    ],
    ["tarih", tam("(?:hari ini )?(?:hari|tanggal) (?:apa|berapa)(?: sekarang| hari ini| ini)?")],
    ["yeniSohbet", tam("(?:buka |mulai |buat )?(?:obrolan|chat|percakapan) baru")],
    ["louder", tam("(?:besarkan|keraskan|naikkan|perbesar) (?:suara|volume)(?:nya)?|lebih keras")],
    [
      "quieter",
      tam("(?:kecilkan|pelankan|turunkan|perkecil) (?:suara|volume)(?:nya)?|lebih pelan"),
    ],
    ["mute", tam("matikan suara(?:nya)?|bisukan(?: suara)?")],
    ["play", tam("(?:putar|mainkan|nyalakan|lanjutkan) (?:musik|lagu)(?:nya)?")],
    ["pause", tam("(?:hentikan|jeda|matikan|berhentikan) (?:musik|lagu)(?:nya)?|jeda")],
    ["next", tam("lagu (?:berikutnya|selanjutnya)|(?:lewati|ganti) lagu(?: ini| ini)?")],
    ["previous", tam("lagu sebelumnya")],
    [
      "battery",
      tam(
        "(?:sisa )?baterai(?:nya|ku)? (?:tinggal |sisa )?berapa(?: persen)?|berapa (?:sisa )?baterai(?:nya|ku)?",
      ),
    ],
  ],
  ac: [/^(?:tolong )?(?:buka|bukakan|jalankan) (?:aplikasi |program )?(.+)$/u],
};

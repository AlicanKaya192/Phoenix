import type { SesliMetinleri } from "./tr";

export const id: SesliMetinleri = {
  dinliyor: "Mendengarkan",
  duydu: "Terdengar",
  gitmedi: "Tidak bisa bertanya",
  konusuyor: "Mengucapkan jawaban",
  sustur: "Diam",
  kapat: "Tutup",
  tasi: "Seret untuk memindahkan",
  yaziyor: "Menulis",
  secenekler: "Pilihannya:",
  sormaz: {
    baslik: "Bekerja tanpa bertanya di obrolan ini",
    alt: "Kamu mengucapkan “izinkan semuanya”. Hal yang tidak bisa dibatalkan tetap ditanyakan.",
    geri: "Tanya lagi",
  },
  mikrofon: {
    kapat: "Matikan mikrofon",
    ac: "Nyalakan mikrofon",
    kapandi: "Mikrofon mati",
    acildi: "Mikrofon menyala",
  },
  anlik: {
    ses: (yuzde) => `Volume ${yuzde}%`,
    sessiz: "Suara dimatikan",
    play: "Musik diputar",
    pause: "Musik dijeda",
    next: "Lagu berikutnya",
    previous: "Lagu sebelumnya",
    calanYok: "Tidak ada yang diputar",
    parlaklik: (yuzde) => `Kecerahan ${yuzde}%`,
    pil: (yuzde, sarjda) => `Baterai ${yuzde}%${sarjda ? ", terhubung ke listrik" : ""}`,
    goruntu: "Tangkapan layar ada di folder Gambar",
    tamam: "Selesai",
    aciliyor: (ad) => `Membuka ${ad}`,
  },
  ayar: {
    grup: "Bicara dengan Phoenix",
    dinle: "Dengarkan saat dipanggil “Phoenix”",
    dinleAciklama:
      "Mikrofon tetap menyala dan hanya menunggu kata “Phoenix”. Ucapanmu diubah menjadi teks di komputer ini dan tidak disimpan. Izin juga bisa kamu berikan dengan suara; yang menghapus data hanya kamu setujui dengan tangan. Saat kamu menanyakan cuaca, hanya nama kota dan harinya yang dikirim ke open-meteo.com.",
    adaKapali: "Tidak berfungsi saat pulau dimatikan.",
    dinliyor: "Mendengarkan. Ucapkan misalnya “Phoenix, what time is it?”",
    hazirlaniyor: "Menyiapkan…",
    dinlemeDosyasi: (boyut: string) =>
      `Model pendengar harus diunduh dulu: ${boyut}, sekali saja, dari huggingface.co.`,
    kart: "Mendengar dengan kartu grafis",
    kartDosyasi: (boyut: string) =>
      `Kartu grafismu bisa mendengarmu lebih cepat dan lebih jarang salah. Modelnya ${boyut}, diunduh sekali saja dari huggingface.co.`,
    sesDosyasi: (boyut: string) =>
      `Model suara harus diunduh dulu: ${boyut}, sekali saja, dari huggingface.co. Sampai itu selesai, jawaban tampil di layar.`,
    indir: "Unduh",
    durdur: "Hentikan",
    iniyor: (yuzde: number) => `Mengunduh: ${yuzde}%`,
    indirilemedi: {
      unreachable:
        "Tidak bisa diunduh. Periksa koneksi internet; dilanjutkan dari tempat berhenti.",
      wrong: "Berkas yang datang bukan yang diharapkan dan sudah dihapus. Coba lagi.",
      not_kept: "Berkas tidak bisa disimpan. Periksa ruang disk.",
    },
    sagir: {
      no_microphone: "Mikrofon tidak ditemukan. Begitu dipasang, pendengaran mulai sendiri.",
      not_allowed:
        "Windows tidak mengizinkan mikrofon: nyalakan di Pengaturan, Privasi & keamanan, Mikrofon.",
      no_model: "Model pendengar tidak bisa dibaca.",
      unsupported: "Belum berfungsi di komputer ini.",
      gone: "Pendengaran berhenti. Matikan lalu nyalakan lagi.",
    },
    dil: "Bahasa yang kamu ucapkan",
    dilAciklama:
      "Berkas bahasanya dipakai bersama, jadi tidak ada lagi yang perlu diunduh. Selain bahasa Turki dan Inggris, hal seperti pengingat dan cuaca dikerjakan agen, bukan Phoenix; sedikit lebih lama.",
    cinceSes: "Suara Tionghoa",
    cinceDosyasi: (boyut: string) =>
      `Untuk mendengar jawaban dalam bahasa Tionghoa, berkas suara tersendiri harus diunduh: ${boyut}, sekali saja, dari huggingface.co. Sampai itu selesai, jawaban tampil di layar. Bahasa ini hanya punya suara perempuan.`,
    cevap: "Jawaban",
    cevapAciklama:
      "Begini jawaban datang saat kamu berbicara. Obrolan yang dimulai dengan suara disimpan di vault tanpa bertanya, kecuali “Jangan pernah simpan” dipilih.",
    sormadan: "Kerjakan ucapanku tanpa bertanya",
    sormadanAciklama:
      "Membuka program, menggambar, menulis berkas, atau mencari di web tidak menunggu izin. Menghapus, mengirim, mengunduh, dan memasang tetap ditanyakan.",
    mikrofon: "Mikrofon",
    mikrofonAciklama:
      "Saat mati, Phoenix sama sekali tidak mendengarmu; yang lain tetap berjalan. Tombol mikrofon di pulau melakukan hal yang sama.",
    mikrofonSimdiKapali: "Mikrofon mati. Phoenix tidak mendengarmu.",
    mikrofonTusu: "Pintasan mikrofon",
    mikrofonTusuAciklama: "Mematikan dan menyalakan mikrofon, di program apa pun kamu berada.",
    mikrofonTuslari: {
      ctrl_shift: "Ctrl + Shift + F9",
      alt: "Alt + F9",
      ctrl_alt: "Ctrl + Alt + F9",
    },
    yollar: { sesli: "Suara", yazi: "Teks di layar" },
    ses: "Suara Phoenix",
    sesAciklama: "Suara dibuat oleh AI di komputer ini.",
    sesler: { F1: "Perempuan", M4: "Laki-laki" },
    dene: "Dengarkan",
    ornek: "Hello, I am Phoenix. You can call me by my name.",
    yer: "Letak teks",
    yerAciklama: "Mulai di tengah layar. Seret ke tempat yang kamu suka dan teks tetap di sana.",
    ortala: "Pindahkan ke tengah",
  },
};

import type { SonraMetinleri } from "./tr";

export const id: SonraMetinleri = {
  zamanla: "Jadwalkan pesan",
  zamaniDegistir: "Ubah waktu",
  zamaniKaldir: "Hapus waktu",
  gonderilecek: (an) => `${an} · akan dikirim`,
  ipucu: (proje) => `${proje} · pesan terjadwal · Ctrl Enter menjadwalkan`,
  hazir: {
    saat: "Satu jam lagi",
    aksam: "Petang",
    sabah: "Pagi",
    kota: "Saat kuota diperbarui",
  },
  baskaZaman: "Waktu lain",
  gun: "Hari",
  saat: "Jam",
  sec: "Pilih",
  baslik: (sayi) => `${sayi} pesan terjadwal`,
  burada: "tetap di sini sampai dikirim",
  duzenle: "Ubah",
  iptal: "Batalkan",
  simdiGonder: "Kirim sekarang",
  duzenleBaslik: "Ubah pesan terjadwal",
  mesaj: "Pesan",
  zaman: "Waktu",
  kaydet: "Simpan",
  tutulan: {
    missed: "Phoenix tidak berjalan saat waktunya tiba. Tidak dikirim.",
    not_taken: "Pesan tidak dapat diserahkan ke agen. Tidak dikirim.",
    locked_by_policy: "File kebijakan komputer ini tidak mengizinkannya. Tidak dikirim.",
  },
  kotaBekler: (an) =>
    an === null
      ? "Kuota habis dan waktu pembaruannya tidak diketahui. Pesan dikirim setelah kuota diperbarui."
      : `Kuota habis, diperbarui ${an}. Pesan dikirim setelah itu.`,
  eksiz: "Pesan dengan file atau gambar tidak dapat dijadwalkan.",
  politika: "File kebijakan komputer ini tidak mengizinkan pesan terjadwal.",
  olmadi: "Phoenix tidak dapat melakukannya. Coba lagi.",
  redler: {
    no_such_message: "Pesan ini sudah tidak ada di daftar; sudah dikirim atau dibatalkan.",
    no_such_chat: "Obrolan ini sudah tidak ada.",
    no_text: "Pesan tidak boleh kosong.",
    too_long: "Pesan terlalu panjang.",
    too_many: "Tidak dapat menjadwalkan pesan lagi. Batalkan salah satu dulu.",
    holds_secret: "Ada yang mirip kata sandi atau kunci di teks ini. Keluarkan.",
    bad_time: "Pilih waktu dalam setahun ini yang belum lewat. Tulis jamnya seperti 09:00.",
    locked_by_policy: "File kebijakan komputer ini tidak mengizinkannya.",
  },
  gorev: {
    baslatti: (ad) => ["Dimulai oleh tugas ", ad],
    kosullar: "tanpa pengawasan · mode ketat",
    bekliyor: "Tugas menunggu",
    beri: (an) => `sejak ${an}`,
    kota: "Kuota",
    doldu: (an) =>
      an === null ? "habis, waktu pembaruan tidak diketahui" : `habis, diperbarui ${an}`,
    bilinmiyor: "tidak diketahui",
    yuzde: (yuzde) => `${yuzde}% terpakai`,
    kartBaslik: (ajan) => `Kuota pemakaian ${ajan} habis`,
    yenilenme: (an, program) => `diperbarui ${an} · dilaporkan ${program}`,
    yenilenmeBilinmiyor: "waktu pembaruan tidak diketahui",
    surer:
      "Tugas menunggu di sini dan berlanjut sendiri dari titik terakhir setelah kuota diperbarui.",
    sorulur:
      "Tugas menunggu di sini. Phoenix tidak menebak kapan kuota diperbarui: Phoenix menanyakannya sesekali, lalu tugas berlanjut dari titik terakhir.",
    durdur: "Hentikan tugas",
    dene: "Coba sekarang",
  },
};

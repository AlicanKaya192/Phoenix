import type { AdaSorMetinleri } from "./tr";

export const id: AdaSorMetinleri = {
  yerTutucu: "Tanya Phoenix",
  devam: "Lanjutkan",
  gonder: "Tanya",
  kapat: "Tutup (Esc)",
  yeni: "Pertanyaan baru",
  secim: (secili) => `AI dan model: ${secili}`,
  yer: (secili) => `Tempat bekerja: ${secili}`,
  yerler: "Tempat bekerja",
  projesiz: "Tanpa proyek",
  projeGerek: (ajan) =>
    `${ajan} tidak bisa bekerja tanpa proyek: tidak ada cara menahannya di satu folder. Buka proyek di Phoenix atau pilih AI lain.`,
  kaydedilir: "Dicatat di vault",
  kaydedilmez: "Tidak dicatat di vault",
  baslamadi: "Obrolan tidak dapat dimulai. Periksa di Phoenix apakah AI sudah siap.",
  gitmedi: "Pesan tidak terkirim. Coba lagi atau buka di obrolan.",
  bilgisayarAcik: "Boleh memakai komputer",
  bilgisayarKapali: "Tidak boleh memakai komputer",
  bilgisayarOlmadi: "Tidak bisa diubah. Alasannya ada di Phoenix, di Pengaturan bagian Keamanan.",
  ayar: {
    ad: "Tanya di pulau",
    aciklama:
      "Di program mana pun, tekan tombol ini sebentar untuk menulis atau tahan untuk berbicara; begitu dilepas pertanyaan terkirim dan jawabannya muncul di pulau. Mikrofon hanya aktif selama ditahan. Obrolan tetap di Phoenix, dan layarmu tidak dikirim.",
    baskasinda: "Program lain memakai tombol ini. Pilih yang lain.",
    yok: "Belum berfungsi di sistem ini.",
    adaKapali: "Tidak berfungsi saat pulau dimatikan.",
    tuslar: {
      kapali: "Mati",
      ctrl_shift: "Ctrl + Shift + Spasi",
      alt: "Alt + Spasi",
      ctrl_alt: "Ctrl + Alt + Spasi",
    },
  },
};

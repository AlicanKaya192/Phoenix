import type { ProjesizMetinleri } from "./tr";

export const id: ProjesizMetinleri = {
  projesiz: "Tanpa proyek",
  projesizOturum: "Sesi tanpa proyek",
  geciciKlasor: "folder sementara",
  aciklama: "Untuk pekerjaan yang tidak butuh proyek; agen mulai di folder sementara yang kosong.",
  basla: "Mulai tanpa proyek",
  yer: "Tempat sesi",
  yeniSohbet: "Obrolan baru",
  acilis: "Mau membahas apa?",
  acilisNotu:
    "Agen hanya menyentuh berkas di folder sementara obrolan ini. Perintah bisa menjangkau ke luar, jadi setiap perintah ditanyakan kepadamu.",
  hazirlaniyor: "Menyiapkan folder sementara…",
  hazirlanamadi: "Folder sementara tidak dapat dibuat.",
  yenidenDene: "Coba lagi",
  sinir: "Alat berkas milik agen hanya membaca dan menulis di folder sementara ini.",
  kabuk:
    "Perintah shell bisa menjangkau luar folder; Phoenix tidak dapat mencegahnya, jadi setiap perintah ditanyakan kepadamu.",
  silinmez: "Phoenix tidak menghapus folder ini.",
  disariOkur: (ajan) =>
    `${ajan} hanya mengubah berkas di folder sementara obrolan ini; berkas lain di komputermu bisa dibacanya tanpa bertanya.`,
  ajanOlmaz: (ajan) =>
    `${ajan} tidak dapat dipakai tanpa proyek: agen dari plugin tidak bisa ditahan di folder ini.`,
  dosyaEkle: "Tambah berkas",
  kopyalandi: (adlar) => `Disalin ke folder sesi: ${adlar}`,
  sirDosyasi: (ad) =>
    `${ad} tidak disalin: berkas dengan nama itu menyimpan kunci atau kata sandi.`,
  kopyalanamadi: (ad) => `${ad} tidak dapat disalin.`,
  eklenemedi: "Berkas tidak dapat ditambahkan.",
  okumaEngellendi: "Pembacaan diblokir: di luar folder sementara",
  yazmaEngellendi: "Penulisan diblokir: di luar folder sementara",
  engelAciklama:
    "Sesi tanpa proyek hanya boleh memakai berkas di folder sementaranya. Kamu bisa menambahkan berkas ke sesi atau membuka sesi baru di proyek.",
  onerilenler: "Sesi yang disarankan",
  yerelGecmis: "dari riwayat lokal",
  neden: {
    message_waiting: "Pesanmu belum sampai ke agen",
    unfinished: "Giliran terhenti di tengah",
    failed: "Giliran terakhir berakhir dengan kesalahan",
  },
  surdur: "Lanjutkan",
  surdurAdi: (baslik) => `Lanjutkan: ${baslik}`,
  yalnizYerel:
    "Saran hanya berasal dari riwayat sesi di komputer ini; tidak ada yang dikirim ke mana pun.",
};

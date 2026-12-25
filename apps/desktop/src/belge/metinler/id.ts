import type { BelgeMetinleri } from "./tr";

export const id: BelgeMetinleri = {
  yorum: "Komentarmu",
  yerTutucu: "Apa yang perlu diubah di sini?",
  gonder: (ajan) => `Kirim ke ${ajan}`,
  vazgec: "Batal",
  gitmedi: "Komentar tidak terkirim. Tulisanmu masih ada.",
  modelSonra: "Agen sedang bekerja: model lain mulai pada giliran berikutnya.",
  ipucu: "Klik satu bagian, tulis apa yang perlu diubah, dan hanya bagian itu yang diubah.",
  duzenlemeIpucu:
    "Klik satu bagian untuk mengubah bentuknya sendiri, atau tulis apa yang harus berubah.",
  kaydedilmedi: "Perubahan tidak disimpan: dokumen sudah berubah. Inilah isinya sekarang.",
  bicim: "Format",
  bicimler: { kalin: "Tebal", italik: "Miring", baslik: "Judul", liste: "Daftar" },
  baglanti: "Tautan",
  adres: "Alamat tautan",
  baglantiYap: "Tambahkan tautan",
  genislik: "Lebar panel",
  genislikIpucu: "Seret untuk mengubah lebar, klik dua kali untuk mengembalikannya",
};

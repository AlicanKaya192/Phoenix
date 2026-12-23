import type { KayitMetinleri } from "./tr";

export const id: KayitMetinleri = {
  soru: "Simpan obrolan ini ke vault-mu?",
  aciklama:
    "Jika ya, sebuah catatan dibuat di vault dan ditulis seiring obrolan berjalan. Obrolan tetap ada di sebelah kiri.",
  kapali: (klasor: string) =>
    `Jika ya, vault diaktifkan dan obrolan ditulis ke catatan di sana: ${klasor}. Obrolan tetap ada di sebelah kiri.`,
  evet: "Ya, simpan",
  hayir: "Tidak, jangan simpan",
  once: "Pilih dulu sebelum pesanmu dikirim.",
  isaret: "di vault",
  isaretAciklama: "Buka catatan obrolan ini di vault",
  ayar: "Simpan obrolan ke vault",
  ayarAciklama:
    "Phoenix dapat bertanya di setiap obrolan baru, atau mengikuti jawabanmu di sini. Obrolan tetap ada di sebelah kiri.",
  sor: "Tanya",
  hep: "Selalu simpan",
  hic: "Jangan pernah simpan",
  klasor: "Obrolan",
  sen: "Kamu",
  dosyalar: "Berkas yang diubah",
};

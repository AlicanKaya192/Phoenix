import type { KopmaMetinleri } from "./tr";

export const id: KopmaMetinleri = {
  kapandi: (ad: string) => `Proses ${ad} berhenti tanpa diduga`,
  yenidenBaglandi: (sayi: number) => `Tersambung kembali · catatan lengkap, ${sayi} peristiwa`,
  yaridaKaldi: "terputus",
  baslik: (sayi: number) =>
    sayi === 1 ? "Satu panggilan alat terputus" : `${sayi} panggilan alat terputus`,
  seninKararin: (ad: string) => `${ad} · keputusanmu`,
  aciklama: () =>
    "Panggilan masih berjalan saat proses berhenti; tidak diketahui sampai mana selesainya. Phoenix tidak pernah menjalankan ulang panggilan yang terputus dengan sendirinya.",
  yenidenCalistir: "Jalankan lagi",
  baskaSoyle: "Tidak, jangan jalankan; aku akan menulis apa yang harus dilakukan",
  yinelendi: "diminta dijalankan lagi",
  yinelenmedi: "tidak dijalankan lagi",
  surdurulemedi: (ad: string) => `Sesi ${ad} tidak bisa dilanjutkan dari titik terakhir`,
  surdurulemediAciklama:
    "Phoenix tidak bisa tersambung kembali pada giliran ini. Catatan obrolan masih ada, tidak ada yang dihapus. Jika kamu menulis pesan baru, Phoenix mencoba sekali lagi.",
  yeniOturum: "Mulai sesi baru",
};

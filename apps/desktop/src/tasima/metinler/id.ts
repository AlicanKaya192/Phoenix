import type { TasimaMetinleri } from "./tr";

export const id: TasimaMetinleri = {
  sen: "Kamu",
  tamaminiGoster: "Tampilkan semua",
  dahaAz: "Tampilkan sedikit",
  disaridaKalan: (sayi) => `${sayi} pesan terlama tidak ikut`,
  gelen: (ad) => `Obrolan yang dipindahkan dari ${ad}`,
  araclar: (ad) => `${ad} · alat`,
  eskisiDuruyor: "Obrolan sebelumnya tetap seperti semula; ini salinan yang dipindahkan.",
};

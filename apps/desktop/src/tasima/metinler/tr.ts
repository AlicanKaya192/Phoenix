import { ayrilmaEki } from "../../dil/turkce";

export const tr = {
  sen: "Sen",
  tamaminiGoster: "Tamamını göster",
  dahaAz: "Daha az göster",
  disaridaKalan: (sayi: number) => `en eski ${sayi} mesaj gitmiyor`,
  gelen: (ad: string) => `${ad}${ayrilmaEki(ad)} taşınan sohbet`,
  araclar: (ad: string) => `${ad} · araçlar`,
  eskisiDuruyor: "Önceki sohbet olduğu gibi duruyor; bu, taşınan kopyası.",
};

export type TasimaMetinleri = typeof tr;

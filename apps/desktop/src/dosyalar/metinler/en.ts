import type { DosyaMetinleri } from "./tr";

export const en: DosyaMetinleri = {
  dosyalar: "Files written",
  kaydedildi: "Saved",
  guncellendi: "Updated",
  acilmadi: "Could not be opened",
  kalan: (sayi) => (sayi === 1 ? "1 more file" : `${sayi} more files`),
};

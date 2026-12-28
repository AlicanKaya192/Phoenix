import type { DosyaMetinleri } from "./tr";

export const id: DosyaMetinleri = {
  dosyalar: "File yang ditulis",
  kaydedildi: "Disimpan",
  guncellendi: "Diperbarui",
  acilmadi: "Tidak dapat dibuka",
  kalan: (sayi) => `${sayi} file lagi`,
};

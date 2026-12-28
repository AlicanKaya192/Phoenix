import type { DosyaMetinleri } from "./tr";

export const fr: DosyaMetinleri = {
  dosyalar: "Fichiers écrits",
  kaydedildi: "Enregistré",
  guncellendi: "Mis à jour",
  acilmadi: "Impossible à ouvrir",
  kalan: (sayi) => (sayi === 1 ? "1 autre fichier" : `${sayi} autres fichiers`),
};

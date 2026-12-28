import type { DosyaMetinleri } from "./tr";

export const de: DosyaMetinleri = {
  dosyalar: "Geschriebene Dateien",
  kaydedildi: "Gespeichert",
  guncellendi: "Aktualisiert",
  acilmadi: "Konnte nicht geöffnet werden",
  kalan: (sayi) => (sayi === 1 ? "1 weitere Datei" : `${sayi} weitere Dateien`),
};

import type { DosyaMetinleri } from "./tr";

export const ru: DosyaMetinleri = {
  dosyalar: "Записанные файлы",
  kaydedildi: "Сохранён",
  guncellendi: "Обновлён",
  acilmadi: "Не удалось открыть",
  kalan: (sayi) => `Ещё файлов: ${sayi}`,
};

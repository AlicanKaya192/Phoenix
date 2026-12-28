import type { DosyaMetinleri } from "./tr";

export const ja: DosyaMetinleri = {
  dosyalar: "書き込んだファイル",
  kaydedildi: "保存しました",
  guncellendi: "更新しました",
  acilmadi: "開けませんでした",
  kalan: (sayi) => `他 ${sayi} 件のファイル`,
};

/** The files an answer names or leaves behind. */
export const tr = {
  dosyalar: "Yazılan dosyalar",
  kaydedildi: "Kaydedildi",
  guncellendi: "Güncellendi",
  acilmadi: "Açılamadı",
  kalan: (sayi: number) => `${sayi} dosya daha`,
};
export type DosyaMetinleri = typeof tr;

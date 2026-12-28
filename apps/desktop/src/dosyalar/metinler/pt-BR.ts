import type { DosyaMetinleri } from "./tr";

export const ptBR: DosyaMetinleri = {
  dosyalar: "Arquivos gravados",
  kaydedildi: "Salvo",
  guncellendi: "Atualizado",
  acilmadi: "Não foi possível abrir",
  kalan: (sayi) => (sayi === 1 ? "mais 1 arquivo" : `mais ${sayi} arquivos`),
};

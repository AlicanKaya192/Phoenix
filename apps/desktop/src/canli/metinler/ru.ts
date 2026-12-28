import type { CanliMetinleri } from "./tr";

export const ru: CanliMetinleri = {
  ad: "Код и результат вживую",
  kod: "Код",
  sonuc: "Результат",
  gizle: "Скрыть",
  onceki: "Назад",
  sonraki: "Вперёд",
  kodYok: "Когда агент пишет файл, код появляется здесь.",
  sonucYok:
    "Когда агент выполняет команду, результат появляется здесь. Значения обучения рисуются линиями.",
  calisiyor: "Выполняется…",
  ciktiYok: "Завершено без вывода.",
  olcum: (ad, sayi) => `${ad}, значений: ${sayi}`,
};

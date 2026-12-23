import type { KopmaMetinleri } from "./tr";

export const ru: KopmaMetinleri = {
  kapandi: (ad: string) => `Процесс ${ad} неожиданно завершился`,
  yenidenBaglandi: (sayi: number) => `Соединение восстановлено · запись полная, событий: ${sayi}`,
  yaridaKaldi: "прервано",
  baslik: (sayi: number) =>
    sayi === 1 ? "Вызов инструмента прерван" : `Прервано вызовов инструментов: ${sayi}`,
  seninKararin: (ad: string) => `${ad} · решать вам`,
  aciklama: () =>
    "Процесс завершился во время выполнения; неизвестно, сколько успело выполниться. Phoenix никогда не повторяет прерванные вызовы сам.",
  yenidenCalistir: "Запустить снова",
  baskaSoyle: "Нет, не запускать; я напишу, что делать",
  yinelendi: "запрошен повторный запуск",
  yinelenmedi: "не запускалось снова",
  surdurulemedi: (ad: string) => `Сеанс ${ad} нельзя продолжить с места остановки`,
  surdurulemediAciklama:
    "В этом ходе Phoenix не смог восстановить соединение. Запись чата сохранена, ничего не удалено. Если вы напишете новое сообщение, он попробует ещё раз.",
  yeniOturum: "Начать новый сеанс",
};

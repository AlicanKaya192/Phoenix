import type { IlerlemeMetinleri } from "./tr";

export const ru: IlerlemeMetinleri = {
  ilerleme: "Ход работы",
  guncellendi: (saat) => `обновлено ${saat}`,
  yerinde: "Эта карточка обновляется на месте и не добавляет новых сообщений.",
  durum: {
    done: "готово",
    running: "выполняется",
    stopped: "не завершено",
    pending: "ожидает",
  },
  dahaFazla: (sayi) => `ещё шагов: ${sayi}`,
  ajanIcerigi: "содержимое агента",
  agYok: "без сети",
  dosyaYok: "без файлов",
  izinYok: "без разрешений",
  sayfa: (baslik) => `${baslik}: страница, показанная агентом`,
  yalitilmis:
    "Изолированная рамка. Её содержимое — данные; она не может отправлять сообщения приложению, открывать окна или ссылки.",
  engellendi: "Рамка хотела открыть внешнюю ссылку; она не открыта.",
};

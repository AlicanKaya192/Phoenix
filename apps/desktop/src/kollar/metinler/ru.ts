import type { KolMetinleri } from "./tr";

export const ru: KolMetinleri = {
  ac: "Открыть ветку",
  kapat: "Закрыть ветку",
  durdur: "Остановить ветку",
  gorev: "Работа, которую передал чат",
  cevapGeldi: (b) => `Пришёл ответ от «${b}»`,
  surenler: (n) => `Веток в работе: ${n}`,
  hepsi: "Ветки этого чата",
  panel: (b) => `Ветка: ${b}`,
  yaz: "Написать в эту ветку",
  gonder: "Отправить",
  gitmedi: "Сообщение не дошло до ветки. Попробуйте ещё раз.",
  arac: { basladi: "Запуск ветки", bakti: "Просмотр веток" },
  haller: {
    calisiyor: "Работает",
    onay: "Ждёт разрешения",
    sira: "Ждёт очереди",
    askida: "Приостановлена",
    bitti: "Готово",
    hata: "Ошибка",
    durduruldu: "Остановлена",
  },
};

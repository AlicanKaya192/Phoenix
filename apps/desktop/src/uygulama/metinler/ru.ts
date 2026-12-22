import type { UygulamaMetinleri } from "./tr";

export const ru: UygulamaMetinleri = {
  kenarCubugu: "Боковая панель",
  menu: "Меню",
  cliOturumlari: "Сеансы CLI",
  klavyeKisayollari: "Сочетания клавиш",
  guncellemeDenetle: "Проверить обновления",
  phoenixHakkinda: "О Phoenix",
  yeniOturum: "Новый сеанс",
  kisayolYeni: "Ctrl N",
  ara: "Поиск",
  kisayolAra: "Ctrl K",
  ajanlar: "Агенты",
  hesaplar: "Аккаунты и модели",
  projeSecilmedi: "Проект не выбран",
  klasorSec: "Выбрать папку",
  oturumlar: "Сеансы",
  gruplar: {
    sabit: "Закреплённые",
    bugun: "Сегодня",
    dun: "Вчера",
    son7: "Последние 7 дней",
    eski: "Ранее",
  },
  bosBaslik: "Сеансов пока нет",
  bosAciklama: "Сеанс появится здесь, когда вы напишете первое сообщение.",
  onay: "одобрение",
  calisiyor: "работает",
  telefon: "Телефон",
  telefonBagli: "Телефон подключён",
  ayarlar: "Настройки",
  iceAktarBaslik: (urun) => `Сеансы ${urun}`,
  aramaYerTutucu: "Поиск по названию и папке",
  oturumlarOkunuyor: "Чтение сеансов…",
  oturumSayisi: (sayi) => {
    const onlar = sayi % 100;
    const birler = sayi % 10;
    if (birler === 1 && onlar !== 11) {
      return `${sayi} сеанс`;
    }
    return birler >= 2 && birler <= 4 && (onlar < 12 || onlar > 14)
      ? `${sayi} сеанса`
      : `${sayi} сеансов`;
  },
  listede: "в списке",
  iceAktarYardim: "Сеансы не копируются: они остаются на месте, только для чтения.",
  seciliSayisi: (sayi) => `Выбрано: ${sayi}`,
  vazgec: "Отмена",
  listeyeEkle: "Добавить в список",
  kapat: "Закрыть",
  bugunSaat: (saat) => `Сегодня ${saat}`,
  dunSaat: (saat) => `Вчера ${saat}`,
};

import type { UygulamaMetinleri } from "./tr";

export const ru: UygulamaMetinleri = {
  kenarCubugu: "Боковая панель",
  menu: "Меню",
  cliOturumlari: "Сеансы CLI",
  klavyeKisayollari: "Сочетания клавиш",
  guncellemeDenetle: "Проверить обновления",
  phoenixHakkinda: "О Phoenix",
  yeniOturum: "Новый сеанс",
  ara: "Поиск",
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
  okunmamis: "не прочитано",
  sesleAcildi: "Этот чат начат голосом",
  sohbetMenusu: {
    yanaAc: "Открыть рядом",
    sabitle: "Закрепить",
    birak: "Открепить",
    okunmamis: "Отметить непрочитанным",
    okundu: "Отметить прочитанным",
    adlandir: "Переименовать",
    dallandir: "Ответвить",
    altSohbet: "Открыть подчат",
    arsivle: "В архив",
    ac: "Открыть в",
    dosyaGezgini: "Проводник",
    terminal: "Терминал",
    tasi: "Переместить",
    yeniGrup: "Новая группа…",
    grupAdi: "Название группы",
    gruptanCikar: "Убрать из группы",
    diger: "Ещё",
    yoluKopyala: "Копировать путь к папке",
    kimligiKopyala: "Копировать ID сеанса",
    sohbetiKopyala: "Копировать чат",
    sil: "Удалить",
    silinsinMi: "Удалить этот чат?",
    silAciklama: "Содержимое чата будет навсегда удалено из Phoenix. Отменить это нельзя.",
    silKalan:
      "Файлы, созданные агентом, заметка в vault, собственная запись агента и старые резервные копии останутся на месте.",
    silOnay: "Удалить навсегда",
    silinemedi: "Не удалось удалить чат. Попробуйте ещё раз.",
    sen: "Вы",
  },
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

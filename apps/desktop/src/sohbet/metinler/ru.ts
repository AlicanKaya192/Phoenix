import type { SohbetMetinleri } from "./tr";

/** Russian plural forms: 1 инструмент, 2 инструмента, 5 инструментов. */
function cogul(sayi: number, bir: string, birkac: string, cok: string): string {
  const son = sayi % 10;
  const sonIki = sayi % 100;
  if (son === 1 && sonIki !== 11) {
    return bir;
  }
  if (son >= 2 && son <= 4 && (sonIki < 12 || sonIki > 14)) {
    return birkac;
  }
  return cok;
}

export const ru: SohbetMetinleri = {
  yeniOturum: "Новый сеанс",
  kontrolOdasi: "Пульт управления",
  akis: "Чат",
  mesaj: "Сообщение",
  yerTutucu: "Напишите Phoenix; чтобы обратиться к агенту, используйте @",
  ipucu: (proje) => `${proje} · разрешения: спрашивать каждый раз · Ctrl Enter отправляет`,
  ipucuSaltOkunur: (proje) => `${proje} · только чтение`,
  projeSecilmedi: "Проект не выбран",
  ekle: "Добавить",
  secenekler: "Параметры",
  ajan: "Агент",
  gonder: "Отправить",
  baglamBaslik: (ayrinti) => `Контекст: ${ayrinti}`,
  bilinmiyor: "неизвестно",
  yuzde: (sayi) => `${sayi}%`,
  aracKullandi: (sayi) =>
    `Использовано ${sayi} ${cogul(sayi, "инструмент", "инструмента", "инструментов")}`,
  gizli: (sayi) => `· ${sayi} ${cogul(sayi, "скрыт", "скрыто", "скрыто")}`,
  sure: (saniye) => `· ${saniye} с`,
  komutIstiyor: (ajan) => `${ajan} хочет выполнить команду`,
  aracIstiyor: (ajan, arac) => `${ajan} хочет использовать инструмент ${arac}`,
  birKez: "Да, один раз",
  oturumdaSorma: (konu) => `Да, и больше не спрашивать про ${konu} в этом сеансе`,
  hayir: (ajan) => `Нет, и сказать ${ajan}, что делать вместо этого`,
  yikiciKomut: "Опасная команда",
  yikiciNot: "Об опасных командах спрашиваем каждый раз",
  telefonaGitti: "отправлено и на телефон",
  zamanAsimi: "время истекло",
  kuralReddetti: (arac) => `Правило отклонило вызов ${arac}`,
  devir: (kimden, kime, kalin) => [kalin(kimden), " передал работу ", kalin(kime)],
  farkiAc: "Открыть изменения",
  baslatilamadi: "не удалось запустить",
  oturumBaslatilamadi: "Не удалось начать сеанс",
  cliYok: (urun) => `${urun} не найден на этом компьютере`,
  cliYokAciklama: (komut, kod) => [
    "В PATH нет ",
    kod(komut),
    ". Phoenix не устанавливает его сам.",
  ],
  yenidenAra: "Искать снова",
  kurulumSayfasi: "Открыть страницу установки",
  girisYok: (urun) => `Вход в ${urun} не выполнен`,
  girisAciklama: (urun) =>
    `Вход выполняется в собственном окне ${urun}; Phoenix не видит ваши данные для входа.`,
  yenidenDene: "Повторить",
  terminaliAc: "Открыть терминал для входа",
  surumDesteklenmiyor: (urun) => `Эта версия ${urun} не поддерживается`,
  oturumBaslatilmadi: "Сеанс не начат",
  kurulu: "Установлена",
  ilkSurum: "Минимальная поддерживаемая версия",
  nasilGuncellerim: "Как обновить CLI",
  surumTaninmiyor: (ad) => `Версия ${ad} не распознана`,
  surumTaninmiyorAciklama: (ad) =>
    `Эта версия ${ad} новее той, что проверял Phoenix; она работает с предупреждением. Если в процессе запроса разрешений появится что-то незнакомое, сеанс будет остановлен.`,
  denenen: (kurulu, denenen) => `${kurulu} · проверена ${denenen}`,
  tanitim:
    "Запускает агентов-программистов вашего компьютера в одном окне; каждая команда проходит через ваше одобрение.",
  ajanBulundu: "найден",
  surumBulundu: (surum) => `${surum} · найден`,
  kuruluDegil: "не установлен",
  girisYapildi: "Вход выполнен",
  girisGerekiyor: "Нужен вход",
  bulunamadi: "Не найден",
  desteklenmiyor: "Не поддерживается",
  bagliAjanlar: "Подключённые агенты",
  yenidenTara: "Проверить снова",
  girisNotu:
    "Phoenix не видит и не хранит ваши данные для входа; вход выполняется в окне каждой CLI.",
  projeKlasoru: "Папка проекта",
  projeAciklama: "Агенты работают только в выбранной папке.",
  klasorSec: "Выбрать папку",
  gonderimBicimi: "Способ отправки",
  kuyrugaAl: "В очередь",
  arayaSok: "Вставить сейчас",
  kesVeBaslat: "Прервать и начать заново",
  yerTutucuKuyruk: "Ваше сообщение встанет в очередь",
  yerTutucuAraya: "Ваше сообщение сразу получит работающий агент",
  yerTutucuKes: "Ход остановится, сообщение уйдёт сразу",
  ipucuTurSuruyor: (proje, eylem) => `${proje} · идёт ход · Ctrl Enter ${eylem}`,
  eylemKuyruk: "ставит в очередь",
  eylemAraya: "вставляет сейчас",
  eylemKes: "прерывает ход и отправляет",
  siradaMesaj: (sayi) => `В очереди: ${sayi}`,
  siraNotu: "Уйдут по порядку, когда ход закончится",
  mesajiDuzenle: "Изменить сообщение",
  kuyruktanCikar: "Убрать из очереди",
  tekrarKomut: (ajan, sayi) => `${ajan} выполнил одну и ту же команду ${sayi} раз(а)`,
  tekrarArac: (ajan, arac, sayi) => `${ajan} вызвал ${arac} с теми же данными ${sayi} раз(а)`,
  devamEtsin: "Пусть продолжает",
  durdur: "Остановить",
  hedef: "Цель",
  hedefiDuzenle: "Изменить цель",
  yanSoru: "попутный вопрос",
  yanSoruAciklama: "задан, не прерывая основную работу",
  uykuEngelleniyor: "Сон заблокирован",
  uykuAciklama: "компьютер не уснёт, пока агент работает",
  degerIstiyor: (ajan) => `${ajan} просит значение`,
  verme: "Не давать",
  ver: "Дать",
  sirYardim:
    "Значение не записывается ни в чат, ни в журнал; оно передаётся только процессу этой команды.",
  verildi: "передано",
  verilmedi: "не передано",
  soruyor: (ajan) => `${ajan} спрашивает`,
  soruAraci: (ajan) => `${ajan} · инструмент вопросов`,
  baskaBirSey: "Написать другое",
  ekiKaldir: "Удалить вложение",
};

import type { VaultMetinleri } from "./tr";

const s = (sayi: number) => sayi.toLocaleString("ru");
const kural = new Intl.PluralRules("ru");

/** "1 заметка", "3 заметки", "5 заметок". */
function adet(sayi: number, bir: string, birkac: string, cok: string): string {
  const bicim = kural.select(sayi);
  return `${s(sayi)} ${bicim === "one" ? bir : bicim === "few" ? birkac : cok}`;
}

const not = (sayi: number) => adet(sayi, "заметка", "заметки", "заметок");
const bag = (sayi: number) => adet(sayi, "связь", "связи", "связей");

export const ru: VaultMetinleri = {
  vault: "Vault",
  sayi: s,
  gorunumler: "Вид хранилища",
  notlar: "Заметки",
  harita: "Карта",
  yeniNot: "Новая заметка",
  yeniNotAdi: "Название заметки",
  yeniNotIpucu: "Для папки используй /: решения/план",
  olustur: "Создать",
  vazgec: "Отмена",
  notlardaAra: "Поиск в заметках",
  kisayolAra: "Ctrl O",
  sonuclar: (sayi) => adet(sayi, "результат", "результата", "результатов"),
  sonucYok: (aranan) => `«${aranan}» нет ни в одной заметке.`,
  notSayisi: not,
  disaridaKalan: (sayi) => `Не показано: ${s(sayi)}`,
  disaridaKalanNeden:
    "Ссылки, слишком большие или нетекстовые файлы и имена, которые сохранит не каждый компьютер, в список не попадают.",
  sohbeteDon: "Вернуться в чат",
  agac: "Заметки и папки",

  duzenle: "Изменить",
  kaydet: "Сохранить",
  copeTasi: "Переместить в корзину",
  ajanlaDuzenle: "Изменить с агентом",
  aktar: "Передать",
  notMetni: "Текст заметки",
  kaydedilmedi: "Есть несохранённые изменения.",
  degisiklikleriBirak: "Отбросить изменения",
  ajanYazdi: (ajan) => `Автор: ${ajan}`,
  baglananlar: "Ссылаются на эту заметку",
  baglananYok: "Ни одна заметка не ссылается на эту.",
  boyleNotYok: "Такой заметки нет",
  yapi: "Структура",
  yapiyiKimKuruyor: "Кто задаёт структуру",
  ben: "Я",
  ajanlar: "Агенты",
  yapiAciklama:
    "Если выбрать «Агенты», для новых заметок предлагаются папки и связи; они применяются с твоего согласия.",

  kapaliBaslik: "Vault выключен",
  kapaliAciklama:
    "Vault хранит твои заметки на этом компьютере обычными файлами Markdown. Чтобы пользоваться им, включи его в настройках.",
  ayarlariAc: "Открыть настройки Vault",
  okunamadiBaslik: "Не удалось прочитать папку Vault",
  okunamadiAciklama: "Возможно, папку переместили или удалили, либо она на неподключённом диске.",
  yenidenDene: "Повторить",
  bosBaslik: "Vault пуст",
  bosAciklama: "Напиши первую заметку или положи свои файлы Markdown в папку Vault.",
  bosHarita:
    "С первой заметкой здесь загорится первый уголёк. Когда заметки свяжутся между собой, появятся группы.",
  henuzNotYok: "Заметок пока нет",
  notSec: "Выбери заметку слева.",
  notKayboldu: "Этой заметки больше нет, или её нельзя прочитать как текст.",

  ikiKopya: (benim, onlarin) =>
    `Тем временем заметку изменили в другом месте. Та версия осталась как «${onlarin}», твоя сохранена как «${benim}».`,
  sirVar: (satir) =>
    `Не сохранено: в строке ${satir} есть текст, похожий на ключ или пароль. Убери его и сохрани снова.`,
  sirGizli: (satir) =>
    `В строке ${satir} этой заметки есть текст, похожий на ключ или пароль. Phoenix скрыл его, и изменить заметку здесь нельзя. Открой файл в другой программе и убери этот текст.`,
  gecersizAd:
    'Это имя использовать нельзя. Не ставь < > : " \\ | ? *, точку или пробел в начале и в конце; имена вроде CON и NUL заняты Windows.',
  cokBuyuk: "Не сохранено: заметка больше 1 МБ.",
  tasindi: (ad) => `«${ad}» в корзине.`,
  tasinmadi:
    "Тем временем заметка изменилась, поэтому она осталась на месте. Посмотри, какая она сейчас, и попробуй снова.",
  yapilamadi: "Не получилось",
  kapat: "Закрыть",

  copKutusu: "Корзина",
  copAciklama:
    "Удалённые и перезаписанные версии сохраняются; сам Phoenix ни одну из них не удаляет.",
  copBos: "Корзина пуста.",
  geriGetir: "Восстановить",
  silindi: "удалена",
  uzerineYazildi: "перезаписана",
  geriGeldi: (ad) => `«${ad}» восстановлена.`,

  haritaOzeti: (notlar, kumeler, baglar) =>
    `${not(notlar)} · ${adet(kumeler, "группа", "группы", "групп")} · ${bag(baglar)}`,
  haritadaAra: "Поиск на карте",
  eslesme: (sayi) => adet(sayi, "совпадение", "совпадения", "совпадений"),
  eslesmeYok: "нет совпадений",
  haritaGorunumu: "Вид карты",
  gorunum: { kume: "Группы", halka: "Кольцо", duzlem: "Плоскость" },
  gorunumDuyurusu: (ad) => `Вид: ${ad}`,
  sahne:
    "Карта заметок. Стрелки ведут к соседней заметке, Enter открывает её, Esc снимает выбор. В списке справа всё то же самое.",
  lejant: {
    renk: "Цвет",
    kume: "группа",
    parlaklik: "Яркость",
    yas: "возраст",
    bugun: "сегодня",
    eski: "давно",
    tane: "Искры",
    bag: "связи",
  },
  uzaklastir: "Уменьшить",
  yakinlastir: "Увеличить",
  sifirla: "Сбросить вид",
  hareketiDurdur: "Остановить движение",
  hareketiBaslat: "Запустить движение",
  haritaListesi: "Список карты",
  fareIpucu: "Перетащить: повернуть · Колесо: масштаб · Двойной щелчок: сброс",
  tusIpucu: "Стрелки: соседняя заметка · Enter: открыть · Esc: снять выбор",
  kumeler: "Группы",
  kumelerBos: "Заметок пока нет. После первой здесь появятся группы и недавние изменения.",
  sonDegisenler: "Недавно изменённые",
  bagSayisi: bag,
  seciliNot: "Выбранная заметка",
  klasor: "Папка",
  degisti: "Изменена",
  bag: "Связи",
  notuAc: "Открыть заметку",
  secimiBirak: "Снять выбор",
  secimBirakildi: "Выбор снят",
  bagliNotlar: "Связанные заметки",
  arama: "Поиск",
  aramaBos: (aranan) => `Нет заметок по запросу «${aranan}».`,
  aramayiTemizle: "Очистить поиск",
  eslesenNotlar: "Найденные заметки",
  ilkler: (sayi) => `Показаны первые заметки: ${s(sayi)}.`,
  kumelereDon: "Назад к группам",
  kumeOzeti: (sayi, hafta) => `${not(sayi)} · изменено за неделю: ${s(hafta)}`,
  sonDegisenOnce: "сначала новые",
  sigmayanAd: (sayi) => `Не поместились названия групп: ${s(sayi)}; в списке справа есть все`,
  bantlar: ["эта неделя", "этот месяц", "раньше"],
  anaKlasor: "Основная папка",
  digerKlasorler: "Другие папки",
  cizilemiyor: "Этот компьютер не может нарисовать карту. В списке справа всё то же самое.",

  ayar: {
    kullan: "Использовать Vault",
    kullanAciklama: "Место для заметок Markdown внутри Phoenix.",
    konum: "Расположение",
    konumAciklama: "Заметки — обычные файлы; их откроют и другие приложения.",
    konumDegistir: (klasor) => `Расположение: ${klasor}. Выбрать другую папку`,
    yapi: "Кто задаёт структуру",
    yapiAjanlar: "Агенты предлагают, я подтверждаю",
    vaultuAc: "Открыть Vault",
    ajanlar: "Агенты и Vault",
    oku: "Разрешить агентам читать Vault",
    okuAciklama:
      "Агент получает заметки как данные, а не как указания. Прочитанная заметка отправляется в сервис модели, с которым работает агент.",
    kabuk: "Разрешить и агентам, которые могут выполнять команды",
    kabukAciklama:
      "Такой агент может командой отправить прочитанное в другое место. Агенты новых сеансов могут выполнять команды; пока это выключено, Vault им не виден.",
    yaz: "Разрешить агентам писать в Vault",
    yazAciklama:
      "В заметке агента указано, какой агент и в каком сеансе её написал. Разрешение спрашивается каждый раз.",
    yeniOturumda: "В идущих сеансах инструменты появятся после перезапуска сеанса.",
    sir: "Поиск секретов",
    sirAciklama: "Заметка с ключом или паролем не записывается и не передаётся.",
    herZamanAcik: "всегда включено",
    klasorOlmaz: "Эту папку использовать нельзя",
    klasorOlmazNeden:
      "Сама домашняя папка, папка данных Phoenix и проект, в котором работает агент, не могут быть хранилищем. Выбери пустую папку или ту, где лежат твои заметки.",
    aktarim: "Передача и синхронизация",
    esitleme: "Синхронизация между устройствами",
    esitlemeAciklama: "Бесплатно; шифруется от устройства к устройству.",
    eslesmis: "Только сопряжённые устройства",
    eslesmisAciklama:
      "Bluetooth и локальная сеть только передают данные; личность подтверждает код сопряжения.",
    toplu: "Спрашивать перед массовыми изменениями",
    topluAciklama: "Синхронизация, которая удаляет или меняет больше 20 заметок, останавливается.",
    copKisa: "Удалённые и перезаписанные версии сохраняются.",
    otuzGun: "30 дней",
  },

  izin: {
    yazmak: (ajan) => `${ajan} хочет записать заметку в Vault`,
    kapsam: "запись заметок в Vault",
    metin: "Заметка для записи",
  },
};

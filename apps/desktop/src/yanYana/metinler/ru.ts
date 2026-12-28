import type { YanYanaMetinleri } from "./tr";

function panel(sayi: number): string {
  const cogul = new Intl.PluralRules("ru").select(sayi);
  if (cogul === "one") {
    return "панель";
  }
  return cogul === "few" ? "панели" : "панелей";
}

export const ru: YanYanaMetinleri = {
  duzen: "Расположение панелей",
  bolmeSayisi: (sayi) => `${sayi} ${panel(sayi)}`,
  bolme: (no, ad) => `Панель ${no}: ${ad}`,
  bolmeNo: (no) => `Панель ${no}`,
  bos: "пусто",
  bosBolme: "Пустая панель",
  menu: "Меню панели",
  tekBasina: "Открыть отдельно",
  degistir: "Показать другой сеанс",
  kapat: "Закрыть панель",
  kapatNotu: "Сеанс не закроется, он продолжит работу на боковой панели.",
  haller: {
    calisiyor: "Работает",
    onay: "Ждёт разрешения",
    sira: "Ждёт очереди",
    askida: "Приостановлен",
    bosta: "Свободен",
    bitti: "Завершён",
  },
  burayaYaziyorsun: "вы пишете сюда",
  oturumAra: "Найти сеанс",
  sonucYok: "Подходящих сеансов нет",
  baskaOturumYok: "Других сеансов нет",
  yeniOturum: "Новый сеанс",
  yeniNotu: "Напишите первое сообщение ниже: сеанс начнётся в этой панели.",
  baskaOturumAc: "Открыть другой сеанс",
  surukleNotu: "Сеанс можно и перетащить сюда с боковой панели.",
  hedef: "вы пишете в эту панель",
  hedefBos: "напишите, чтобы начать новый сеанс",
  hedefSaltOkunur: "только чтение",
  tusEnter: "Enter",
  bolmeDegistirir: "другая панель",
  yerTutucu: "Напишите сеансу в этой панели",
  yerTutucuBos: "Напишите первое сообщение нового сеанса или выберите сеанс выше",
  yerTutucuSaltOkunur: "Этот сеанс только для чтения, писать в него здесь нельзя",
  rakamNotu:
    "Чтобы ответить, нажмите на вариант; цифровые клавиши действуют только в панели, в которую вы пишете.",
  sekmede: "Во вкладках",
  sekmeler: "Панели во вкладках",
  onay: "одобрение",
  kenariAc: "Открыть боковую панель",
  acikKalir: "Открытый сеанс останется здесь",
  birak: "Отпустите здесь, чтобы открыть рядом",
  birakSonuc: (ad, kalin) => ["Сеанс ", kalin(ad), " станет панелью 2, и вы будете писать в неё."],
  birakNotu:
    "Можно и без перетаскивания: кнопками расположения вверху или выбрав сеанс в пустой панели.",
  bolmeyeBirak: "Отпустите здесь",
};

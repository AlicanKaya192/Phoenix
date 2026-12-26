import type { GuvenlikMetinleri } from "./tr";

const KURAL = new Intl.PluralRules("ru");

function adet(sayi: number, bir: string, birkac: string, cok: string): string {
  const bicim = KURAL.select(sayi);
  if (bicim === "one") {
    return `${sayi} ${bir}`;
  }
  return `${sayi} ${bicim === "few" ? birkac : cok}`;
}

export const ru: GuvenlikMetinleri = {
  yineDeSor: "Всё равно спрашивать",
  sirDosyasi: "Перед чтением файлов с ключами и паролями",
  sirDosyasiAciklama:
    "Файлы вроде .env, .npmrc и *.pem. Если выключить, агенты читают их без вопроса, и содержимое уходит модели.",
  sesleZarar: "Перед удалением, оплатой или отправкой по голосовой просьбе",
  sesleZararAciklama:
    "Если выключить, всё, о чём вы просите голосом, выполняется на этом компьютере без вопроса, даже если это нельзя отменить.",
  kayitliIzinler: "Сохранённые разрешения",
  kapaliGelir: "Сохранённые разрешения · по умолчанию выключены",
  kaydetmeyeIzinVer: "Разрешить сохранять правило из карточки разрешения",
  kaydetmeyeIzinVerAciklama: "Сохранённые правила выполняют подходящие команды без вопроса.",
  kayitliIzin: (sayi) =>
    adet(sayi, "сохранённое разрешение", "сохранённых разрешения", "сохранённых разрешений"),
  ornekNotu: "пример: переключатель включён",
  uygulanmiyor: "переключатель выключен: сейчас не действуют",
  kalip: "Шаблон",
  arac: "Инструмент",
  proje: "Проект",
  sure: "Осталось",
  kabuk: "Оболочка",
  saatKaldi: (saat) => `ещё ${saat} ч`,
  dakikaKaldi: (dakika) => `ещё ${dakika} мин`,
  kaldir: "Удалить",
  izniKaldir: (kalip) => `Удалить: ${kalip}`,
  kayitNotu:
    "Сохранённое разрешение действует только для своего проекта, инструмента и шаблона и истекает. Опасные команды и запрещающие правила оно никогда не обходит.",
  kayitlarOkunamadi: "Не удалось прочитать сохранённые разрешения",
  izinKaldirilamadi: "Не удалось удалить разрешение",

  guvenlikDenetimi: "Проверка безопасности",
  henuzDenetlenmedi: "Проверки ещё не было",
  sonDenetim: (zaman) => `Последняя проверка: ${zaman}`,
  simdiDenetle: "Проверить сейчас",
  denetlenemedi: "Не удалось проверить",
  madde: (sayi) => adet(sayi, "пункт", "пункта", "пунктов"),
  uyari: (sayi) => adet(sayi, "предупреждение", "предупреждения", "предупреждений"),
  ayarGevsetildi: (sayi) =>
    adet(sayi, "настройка ослаблена", "настройки ослаблены", "настроек ослаблено"),
  yalnizBuBilgisayar: "Ядро слушает только 127.0.0.1",
  baskalariErisebilir: "Ядро слушает адрес, доступный другим компьютерам",
  kayitSifreli: "Журнал зашифрован",
  kayitSifresiz: "Журнал не зашифрован",
  kayitBakilamadi: "Не удалось посмотреть, зашифрован ли журнал",
  klasorKapali: "Папка правил и журнала закрыта для агентов",
  klasorKapaliAyrinti: "вызовы, в которых названа эта папка, отклоняются",
  klasorAcik: "Папка правил и журнала открыта для агентов",
  acik: "включены",
  kapali: "выключены",
  yeniKurulumdaki: "как в новой установке",
  dahaSiki: "строже, чем в новой установке",
  gevsetildi: "ослаблено",
  baziIslemlerSorulmaz: "некоторые действия выполняются без вопроса",
  hicbirIslemSorulmaz: "ни об одном действии не спрашивается",
  gecerliIzin: (sayi) =>
    adet(sayi, "действующее разрешение", "действующих разрешения", "действующих разрешений"),
  uygulanmayanIzin: (sayi) => `${sayi} сохранено, не действует`,
  yedekAnahtari: "Ключ к копиям",
  anahtarAktarilmadi: "не экспортировался",
  anahtarAktarildi: (zaman) => `экспортирован: ${zaman}`,
  ayaraGit: "К настройке",
  denetimNotu:
    "Проверка только читает; результат остаётся на этом экране. Настройка считается ослабленной, если спрашивает реже, чем в новой установке.",

  tanilamaPaketi: "Диагностический пакет",
  tanilamaAciklama:
    "Создаёт файл для сообщения об ошибке. Он никуда не загружается; просмотри его, прежде чем делиться.",
  paketiOlustur: "Создать пакет",
  sonBirSaat:
    "События за последний час · только тип, время, имя инструмента, решение и признак ошибки",
  surumVeAyarlar: "Версии и сводка настроек",
  paketteYok: "Твои сообщения, команды, пути и содержимое файлов: в пакете их нет",
  paketKaydedildi: "Пакет сохранён.",
  paketKaydedilemedi: "Не удалось сохранить пакет",
};

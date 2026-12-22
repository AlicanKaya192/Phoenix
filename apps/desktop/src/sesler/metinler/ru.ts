import type { SesMetinleri } from "./tr";

export const ru: SesMetinleri = {
  grup: "Звуки уведомлений",
  durum: { acik: "включены", kapali: "выключены" },
  aciklama: "Пока звуки выключены, ничто не звучит.",
  secenekler: "Настройки звука",
  olaylar: {
    onay: "Ждёт разрешения",
    bitti: "Готово",
    hata: "Ошибка",
    mesaj: "Сообщение между агентами",
  },
  sesler: {
    "kisa-can": "Короткий колокольчик",
    yumusak: "Мягкий",
    "iki-vurus": "Два удара",
    yok: "Нет",
  },
  dinle: (olay) => `Прослушать: ${olay}`,
  ozelZil: "Свой звук",
  ozelZilAciklama:
    "Только звуковой файл, который ты выберешь на этом компьютере. Адреса и загрузки не принимаются.",
  dosyaSec: "Выбрать файл",
  duzey: "Громкость",
  sorunlar: {
    missing: "Выбранного файла больше нет на месте.",
    unreadable: "Файл повреждён или не читается.",
    too_large: "Файл слишком большой; можно не больше 2 МБ.",
    unsupported: "Воспроизводятся только файлы WAV и MP3.",
    failed: "Phoenix не смог получить доступ к файлу.",
  },
  hazirDonuldu: "Вместо него звучит встроенный звук.",
};
